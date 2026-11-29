// netlify/functions/create-order.cjs
// Серверное оформление заказа (в т.ч. гостевого). Клиент присылает только
// идентификаторы товаров, количества и контакты; цены, склад, доставка,
// номер заказа и статусы определяются здесь через Firebase Admin SDK.
// Письма покупателю и магазину строятся только из серверных данных.

const { Resend } = require('resend');
const firebaseAdmin = require('./_lib/firebaseAdmin.cjs');
const { getHeader, getClientIp } = require('./_lib/formGuard.cjs');
const { checkRateLimit } = require('./_lib/rateLimit.cjs');
const logic = require('./_lib/orderLogic.cjs');

const { MESSAGES, OrderError } = logic;

const ALLOWED_ORIGINS = [
    'https://kvitko-sweet.netlify.app',
    'https://www.kvitko-sweet.netlify.app',
    'http://localhost:5173',
    'http://localhost:3000',
    'http://localhost:8888',
];

const FROM_ADDRESS = 'Kvitko Sweet <noreply@kvitko-sweet.netlify.app>';
const DEFAULT_SHOP_EMAIL = 'kvetiny.na.paloucku@gmail.com';

// --------------------------------------------------------------- helpers

function corsHeaders(event) {
    const origin = getHeader(event.headers, 'origin');
    return {
        'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
        'Vary': 'Origin',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
    };
}

function respond(headers, statusCode, payload) {
    return { statusCode, headers, body: JSON.stringify(payload) };
}

// ----------------------------------------------------------------- order

async function loadActiveDoc(admin, collection, id) {
    const snap = await admin.db.collection(collection).doc(id).get();
    if (!snap.exists) return null;
    const data = snap.data();
    if (data.isActive === false) return null;
    return data;
}

async function createOrder(admin, input, userId, clientIp) {
    const { db, FieldValue, Timestamp } = admin;

    // Справочники вне транзакции: их не меняем, достаточно актуального чтения.
    const payment = await loadActiveDoc(admin, 'paymentMethods', input.paymentMethodId);
    if (!payment) throw new OrderError(400, 'Zvolený způsob platby není dostupný.', { field: 'paymentMethodId' });

    let zone = null;
    let store = null;
    if (input.delivery.type === 'delivery') {
        zone = await loadActiveDoc(admin, 'deliveryZones', input.delivery.zoneId);
        if (!zone) throw new OrderError(400, 'Zvolená zóna doručení není dostupná.', { field: 'zoneId' });
    } else {
        store = await loadActiveDoc(admin, 'stores', input.delivery.storeId);
        if (!store) throw new OrderError(400, 'Zvolená prodejna není dostupná.', { field: 'storeId' });
    }

    const now = new Date();
    const dateKey = logic.pragueDateKey(now);
    const counterRef = db.collection('orderCounters').doc(dateKey);
    const orderRef = db.collection('orders').doc();
    const productRefs = input.products.map(p => db.collection('products').doc(p.productId));
    const demand = logic.bouquetElementDemand(input.bouquets);
    const flowerIds = Array.from(demand.keys());
    const flowerRefs = flowerIds.map(id => db.collection('flowers').doc(id));

    let idempotencyRef = null;
    if (input.idempotencyKey) {
        const scope = userId !== 'guest' ? `uid:${userId}` : `ip:${clientIp}`;
        const salt = process.env.RATE_LIMIT_SALT || process.env.FIREBASE_PROJECT_ID || '';
        const docId = logic.idempotencyDocId(scope, input.idempotencyKey, salt);
        idempotencyRef = db.collection('idempotency').doc(docId);
    }

    return db.runTransaction(async tx => {
        // ---- reads (все до первой записи)
        const refs = [counterRef, ...productRefs, ...flowerRefs];
        if (idempotencyRef) refs.push(idempotencyRef);
        const snaps = await tx.getAll(...refs);

        const counterSnap = snaps[0];
        const productSnaps = snaps.slice(1, 1 + productRefs.length);
        const flowerSnaps = snaps.slice(1 + productRefs.length, 1 + productRefs.length + flowerRefs.length);
        const idempotencySnap = idempotencyRef ? snaps[snaps.length - 1] : null;

        // ---- idempotency replay (до проверок склада, чтобы повтор прошёл даже при остатке 0)
        if (idempotencySnap && idempotencySnap.exists) {
            const existing = idempotencySnap.data();
            const expiresAtMs =
                existing && existing.expiresAt && typeof existing.expiresAt.toMillis === 'function'
                    ? existing.expiresAt.toMillis()
                    : 0;
            if (expiresAtMs > Date.now() && existing.orderId && existing.orderNumber) {
                return {
                    replayed: true,
                    result: {
                        orderId: existing.orderId,
                        orderNumber: existing.orderNumber,
                        totalPrice: existing.totalPrice,
                    },
                };
            }
        }

        const flowerDocs = new Map();
        flowerSnaps.forEach((snap, i) => flowerDocs.set(flowerIds[i], snap.exists ? snap.data() : null));

        // ---- products
        const items = [];
        const stockUpdates = [];
        input.products.forEach((line, i) => {
            const snap = productSnaps[i];
            if (!snap.exists) throw new OrderError(409, MESSAGES.UNAVAILABLE, { productId: line.productId });
            const product = snap.data();
            const unitPrice = logic.effectiveProductPrice(product);
            if (unitPrice === null) throw new OrderError(409, MESSAGES.UNAVAILABLE, { productId: line.productId });
            if (!logic.hasProductStock(product, line.quantity)) {
                throw new OrderError(409, MESSAGES.OUT_OF_STOCK, { productId: line.productId });
            }
            const nextStock = logic.nextStockQuantity(product, line.quantity);
            if (nextStock !== undefined) stockUpdates.push({ ref: productRefs[i], stockQuantity: nextStock });
            items.push({
                id: line.productId,
                name: typeof product.name === 'string' ? product.name : logic.getDisplayName(product.name),
                price: unitPrice,
                quantity: line.quantity,
                imageUrl: typeof product.imageUrl === 'string' ? product.imageUrl : '',
            });
        });

        // ---- custom bouquets (цена пересчитывается из `flowers`, склад списывается по суммарному спросу)
        input.bouquets.forEach((b, i) => {
            const priced = logic.priceBouquet(b, flowerDocs, demand);
            items.push({
                id: b.cartItemId || `bouquet-${orderRef.id}-${i + 1}`,
                name: 'Vlastní kytice',
                price: priced.unitPrice,
                quantity: b.quantity,
                imageUrl: priced.imageUrl,
                isCustomBouquet: true,
                customBouquetData: priced.customBouquetData,
            });
        });

        const flowerStockUpdates = [];
        flowerIds.forEach((id, i) => {
            const update = logic.nextFlowerStockUpdate(flowerDocs.get(id), demand.get(id));
            if (update) flowerStockUpdates.push({ ref: flowerRefs[i], update });
        });

        const subtotal = logic.roundMoney(items.reduce((s, it) => s + it.price * it.quantity, 0));
        const deliveryFee = logic.computeDeliveryFee(input.delivery.type, zone, subtotal);
        const totalPrice = logic.roundMoney(subtotal + deliveryFee);

        const last = counterSnap.exists ? Number(counterSnap.data().last) || 0 : 0;
        const sequence = last + 1;
        const orderNumber = logic.formatOrderNumber(dateKey, sequence);

        const address = input.delivery.type === 'delivery'
            ? input.delivery.address
            : { street: '', city: '', postalCode: '' };

        const doc = {
            orderNumber,
            userId,
            items,
            totalPrice,
            status: 'pending',
            paymentStatus: 'pending',
            shippingAddress: {
                street: address.street,
                city: address.city,
                postalCode: address.postalCode,
                country: logic.COUNTRY,
            },
            customerInfo: input.customer,
            delivery: {
                type: input.delivery.type,
                zoneId: input.delivery.type === 'delivery' ? input.delivery.zoneId : input.delivery.storeId,
                zoneName: input.delivery.type === 'delivery'
                    ? String(zone.name || '')
                    : `${store.name || ''} - ${store.address || ''}, ${store.city || ''}`,
                price: deliveryFee,
            },
            payment: {
                methodId: input.paymentMethodId,
                methodName: String(payment.name || ''),
            },
            createdAt: FieldValue.serverTimestamp(),
        };

        // ---- writes
        stockUpdates.forEach(u => tx.update(u.ref, { stockQuantity: u.stockQuantity }));
        flowerStockUpdates.forEach(u => tx.update(u.ref, u.update));
        tx.set(counterRef, { last: sequence, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        tx.create(orderRef, doc);
        if (idempotencyRef) {
            tx.set(idempotencyRef, {
                orderId: orderRef.id,
                orderNumber,
                totalPrice,
                createdAt: FieldValue.serverTimestamp(),
                // Для TTL-политики Firestore (поле expiresAt).
                expiresAt: Timestamp.fromMillis(Date.now() + logic.IDEMPOTENCY_TTL_MS),
            });
        }

        return { replayed: false, orderId: orderRef.id, order: { ...doc, subtotal } };
    });
}

async function sendEmails(order) {
    if (!process.env.RESEND_API_KEY) {
        console.error('create-order: RESEND_API_KEY missing, notification emails skipped');
        return;
    }
    const resend = new Resend(process.env.RESEND_API_KEY);
    const customer = logic.buildCustomerEmail(order);
    const shop = logic.buildShopEmail(order);
    const shopEmail = process.env.ADMIN_EMAIL || DEFAULT_SHOP_EMAIL;

    const results = await Promise.allSettled([
        resend.emails.send({ from: FROM_ADDRESS, to: order.customerInfo.email, subject: customer.subject, html: customer.html }),
        resend.emails.send({ from: FROM_ADDRESS, to: shopEmail, subject: shop.subject, html: shop.html }),
    ]);
    results.forEach((r, i) => {
        const who = i === 0 ? 'customer' : 'shop';
        if (r.status === 'rejected') {
            console.error(`create-order: ${who} email failed for ${order.orderNumber}:`, r.reason);
        } else if (r.value && r.value.error) {
            console.error(`create-order: ${who} email rejected for ${order.orderNumber}:`, r.value.error);
        }
    });
}

// ---------------------------------------------------------------- handler

exports.handler = async function (event) {
    const headers = corsHeaders(event);

    if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
    if (event.httpMethod !== 'POST') return respond(headers, 405, { error: MESSAGES.GENERIC });

    // ---- body size + JSON
    const raw = event.isBase64Encoded
        ? Buffer.from(event.body || '', 'base64').toString('utf8')
        : (event.body || '');
    if (Buffer.byteLength(raw, 'utf8') > logic.LIMITS.MAX_BODY_BYTES) {
        return respond(headers, 413, { error: MESSAGES.TOO_LARGE });
    }
    let body;
    try {
        body = JSON.parse(raw);
    } catch {
        return respond(headers, 400, { error: MESSAGES.INVALID });
    }

    if (logic.isHoneypotTripped(body)) {
        console.warn('create-order: honeypot tripped');
        return respond(headers, 400, { error: MESSAGES.INVALID });
    }

    const validation = logic.validateOrderInput(body);
    if (!validation.ok) {
        const payload = { error: validation.error };
        if (validation.field) payload.field = validation.field;
        return respond(headers, 400, payload);
    }

    let admin;
    try {
        admin = firebaseAdmin.getAdmin();
    } catch (err) {
        console.error('create-order: admin init failed', err);
        admin = null;
    }
    if (!admin) {
        console.error('create-order: Firebase Admin credentials are not configured');
        return respond(headers, 500, { error: MESSAGES.GENERIC });
    }

    try {
        // ---- auth (необязательна: гость → 'guest')
        let userId = 'guest';
        const authHeader = getHeader(event.headers, 'authorization');
        if (authHeader) {
            const match = /^Bearer\s+(\S+)$/i.exec(authHeader.trim());
            if (!match) return respond(headers, 401, { error: MESSAGES.AUTH });
            try {
                const decoded = await admin.auth.verifyIdToken(match[1]);
                userId = decoded.uid;
            } catch (err) {
                console.warn('create-order: invalid ID token', err && err.code);
                return respond(headers, 401, { error: MESSAGES.AUTH });
            }

            // Проверка блокировки пользователя (до rate limit, чтобы не тратить квоту).
            const userSnap = await admin.db.collection('users').doc(userId).get();
            if (userSnap.exists && userSnap.data() && userSnap.data().status === 'blocked') {
                return respond(headers, 403, { error: MESSAGES.BLOCKED });
            }
        }

        // ---- rate limit (per IP, Firestore)
        const clientIp = getClientIp(event);
        const rate = await checkRateLimit({
            bucket: 'order',
            key: clientIp,
            max: logic.RATE_LIMIT.MAX,
            windowMs: logic.RATE_LIMIT.WINDOW_MS,
            fallbackToMemory: false,
        });
        if (rate.limited) {
            return {
                ...respond(headers, 429, { error: MESSAGES.RATE_LIMIT }),
                headers: { ...headers, 'Retry-After': String(rate.retryAfterSec) },
            };
        }

        const created = await createOrder(admin, validation.value, userId, clientIp);
        if (created.replayed) {
            return respond(headers, 200, created.result);
        }

        const { orderId, order } = created;
        try {
            await sendEmails(order);
        } catch (err) {
            console.error('create-order: email sending crashed', err);
        }

        return respond(headers, 200, { orderId, orderNumber: order.orderNumber, totalPrice: order.totalPrice });
    } catch (err) {
        if (err instanceof OrderError) {
            const payload = { error: err.userMessage };
            if (err.extra.productId) payload.productId = err.extra.productId;
            if (err.extra.field) payload.field = err.extra.field;
            return respond(headers, err.statusCode, payload);
        }
        console.error('create-order: failed', err);
        return respond(headers, 500, { error: MESSAGES.GENERIC });
    }
};

// Для тестов/отладки.
exports._internal = { getClientIp, corsHeaders };
