// netlify/functions/_lib/orderLogic.cjs
// Чистая (без Firestore / сети) логика серверного оформления заказа:
// валидация входа, цены, доставка, номер заказа, HTML писем, rate limit.
// Всё здесь детерминировано и покрыто тестами (src/lib/orderLogic.test.ts).

const crypto = require('crypto');
const {
    toMoney, roundMoney, effectivePrice, lineTotal, computeDeliveryFee, bouquetTotal, orderTotals,
} = require('../../../src/lib/pricing.mjs');
const { HONEYPOT_FIELD, isHoneypotTripped } = require('./honeypot.cjs');
const { RATE_LIMIT, hashClientKey, evaluateRateLimit } = require('./rateLimit.cjs');

const LIMITS = {
    MAX_BODY_BYTES: 32 * 1024,
    MAX_LINES: 30,
    MIN_QTY: 1,
    MAX_QTY: 99,
    MAX_BOUQUET_FLOWER_LINES: 40,
    MAX_BOUQUET_ADDITION_LINES: 20,
    NAME: 80,
    EMAIL: 254,
    PHONE: 30,
    STREET: 200,
    CITY: 100,
    NOTE: 1000,
    BOUQUET_MESSAGE: 500,
    ID: 128,
    IMAGE_URL: 500,
};

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MESSAGES = {
    GENERIC: 'Objednávku se nepodařilo vytvořit. Zkuste to prosím znovu.',
    INVALID: 'Neplatná data objednávky.',
    TOO_LARGE: 'Požadavek je příliš velký.',
    RATE_LIMIT: 'Příliš mnoho objednávek v krátké době. Zkuste to prosím za několik minut.',
    OUT_OF_STOCK: 'Některé zboží již není skladem v požadovaném množství.',
    UNAVAILABLE: 'Některá položka v košíku již není dostupná.',
    AUTH: 'Platnost přihlášení vypršela. Obnovte prosím stránku a zkuste to znovu.',
    BLOCKED: 'Váš účet je zablokován.',
    EMPTY_CART: 'Košík je prázdný.',
};

const COUNTRY = 'Česká republika';

class OrderError extends Error {
    constructor(statusCode, userMessage, extra) {
        super(userMessage);
        this.name = 'OrderError';
        this.statusCode = statusCode;
        this.userMessage = userMessage;
        this.extra = extra || {};
    }
}

// ---------------------------------------------------------------- helpers

function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v) &&
        (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
}

/** Однострочный текст: без управляющих символов, схлопнутые пробелы. */
function cleanLine(v) {
    return String(v).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Многострочный текст: переносы строк сохраняются, прочие управляющие — нет. */
function cleanMultiline(v) {
    return String(v)
        .replace(/\r\n?/g, '\n')
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function isValidEmail(v) {
    return typeof v === 'string' && v.length <= LIMITS.EMAIL &&
        /^[^\s@<>"',;:()[\]\\]+@[^\s@<>"',;:()[\]\\]+\.[^\s@<>"',;:()[\]\\]{2,}$/.test(v);
}

/** Телефон: допускаем пробелы, дефисы, скобки; храним как ввёл покупатель (очищенный). */
function normalizePhone(v) {
    const cleaned = cleanLine(v);
    const digits = cleaned.replace(/[\s\-().\/]/g, '');
    if (!/^\+?\d{9,15}$/.test(digits)) return null;
    return cleaned;
}

/** PSČ: 5 цифр, допускается пробел после третьей. Нормализуем в «110 00». */
function normalizePostalCode(v) {
    const compact = cleanLine(v).replace(/\s/g, '');
    if (!/^\d{5}$/.test(compact)) return null;
    return `${compact.slice(0, 3)} ${compact.slice(3)}`;
}

/** Firestore document id: без «/», не «.»/«..», без управляющих символов. */
function isValidDocId(v) {
    return typeof v === 'string' && v.length >= 1 && v.length <= LIMITS.ID &&
        v !== '.' && v !== '..' && !v.includes('/') && !/^__.*__$/.test(v) &&
        !/[\u0000-\u001f\u007f-\u009f\s]/.test(v);
}

function isValidQuantity(q) {
    return Number.isInteger(q) && q >= LIMITS.MIN_QTY && q <= LIMITS.MAX_QTY;
}

/** Проверка UUID для ключа идемпотентности (v1-v5 / общий формат 8-4-4-4-12). */
function isValidIdempotencyKey(v) {
    return typeof v === 'string' && UUID_RE.test(v);
}

/** Идентификатор документа idempotency/{docId}: sha256 hex от `${salt}|${scope}|${key}`. */
function idempotencyDocId(scope, key, salt) {
    return crypto.createHash('sha256').update(`${salt || ''}|${scope}|${key}`).digest('hex');
}

// validateOrderInput constructs the normalized fields in a fixed order.
// The idempotency document needs no copy of addresses, phone numbers or notes.
function orderRequestHash(input) {
    return crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex');
}

/** Картинка товара-букета от клиента: только same-origin путь или https. */
function sanitizeImageUrl(v) {
    if (typeof v !== 'string' || v.length > LIMITS.IMAGE_URL) return '';
    if (/^\/(?!\/)[\w\-./%]*$/.test(v)) return v;
    if (/^https:\/\/[\w\-.]+(:\d+)?\/[^\s"'<>]*$/.test(v)) return v;
    return '';
}

function getDisplayName(name) {
    if (typeof name === 'string') return name;
    if (name && typeof name === 'object') {
        return name.cs || name.en || name.uk || Object.values(name).find(x => typeof x === 'string') || '';
    }
    return '';
}

// -------------------------------------------------------------- validation

function fail(field, error) {
    return { ok: false, error: error || MESSAGES.INVALID, field };
}

function readText(src, key, max, { required = false, multiline = false } = {}) {
    const raw = src ? src[key] : undefined;
    if (raw === undefined || raw === null || raw === '') {
        return required ? { error: true } : { value: '' };
    }
    if (typeof raw !== 'string') return { error: true };
    const value = multiline ? cleanMultiline(raw) : cleanLine(raw);
    if (value.length > max) return { error: true };
    if (required && value === '') return { error: true };
    return { value };
}

function validateLineList(list, maxLines, fieldPrefix) {
    if (list === undefined || list === null) return { value: [] };
    if (!Array.isArray(list) || list.length > maxLines) return { error: fieldPrefix };
    const merged = new Map();
    for (let i = 0; i < list.length; i++) {
        const line = list[i];
        if (!isPlainObject(line) || !isValidDocId(line.id) || !isValidQuantity(line.quantity)) {
            return { error: `${fieldPrefix}[${i}]` };
        }
        merged.set(line.id, (merged.get(line.id) || 0) + line.quantity);
    }
    const value = [];
    for (const [id, quantity] of merged) {
        if (quantity > LIMITS.MAX_QTY) return { error: fieldPrefix };
        value.push({ id, quantity });
    }
    return { value };
}

/**
 * Проверяет и очищает тело запроса create-order.
 * Возвращает { ok: true, value } или { ok: false, error, field }.
 *
 * Ожидаемая форма:
 * {
 *   items: [
 *     { kind: 'product', productId, quantity },
 *     { kind: 'customBouquet', cartItemId?, quantity, imageUrl?,
 *       bouquet: { flowers: [{id, quantity}], wrappingId?, additionalItems: [{id, quantity}], message? } }
 *   ],
 *   customer: { firstName, lastName, email, phone, note? },
 *   delivery: { type: 'delivery' | 'pickup', zoneId?, storeId?,
 *               address?: { street, city, postalCode } },
 *   paymentMethodId,
 *   expectedTotal, // сумма, которую подтвердил покупатель, только для сравнения
 *   idempotencyKey?, // UUID (необязательно) — защита от дублей при повторе запроса
 *   company_fax?     // honeypot — должен быть пустым
 * }
 */
function validateOrderInput(body) {
    if (!isPlainObject(body)) return fail(undefined);

    // ---- items
    const items = body.items;
    if (!Array.isArray(items) || items.length === 0) return fail('items', MESSAGES.EMPTY_CART);
    if (items.length > LIMITS.MAX_LINES) return fail('items');

    const productQty = new Map();
    const bouquets = [];
    for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const field = `items[${i}]`;
        if (!isPlainObject(it)) return fail(field);
        if (!isValidQuantity(it.quantity)) return fail(`${field}.quantity`);

        if (it.kind === 'product') {
            if (!isValidDocId(it.productId)) return fail(`${field}.productId`);
            const total = (productQty.get(it.productId) || 0) + it.quantity;
            if (total > LIMITS.MAX_QTY) return fail(`${field}.quantity`);
            productQty.set(it.productId, total);
        } else if (it.kind === 'customBouquet') {
            const b = it.bouquet;
            if (!isPlainObject(b)) return fail(`${field}.bouquet`);
            const fl = validateLineList(b.flowers, LIMITS.MAX_BOUQUET_FLOWER_LINES, `${field}.bouquet.flowers`);
            if (fl.error) return fail(fl.error);
            if (fl.value.length === 0) return fail(`${field}.bouquet.flowers`);
            const ad = validateLineList(b.additionalItems, LIMITS.MAX_BOUQUET_ADDITION_LINES, `${field}.bouquet.additionalItems`);
            if (ad.error) return fail(ad.error);
            let wrappingId = null;
            if (b.wrappingId !== undefined && b.wrappingId !== null && b.wrappingId !== '') {
                if (!isValidDocId(b.wrappingId)) return fail(`${field}.bouquet.wrappingId`);
                wrappingId = b.wrappingId;
            }
            const msg = readText(b, 'message', LIMITS.BOUQUET_MESSAGE, { multiline: true });
            if (msg.error) return fail(`${field}.bouquet.message`);
            let cartItemId = '';
            if (it.cartItemId !== undefined && it.cartItemId !== null && it.cartItemId !== '') {
                if (!isValidDocId(it.cartItemId)) return fail(`${field}.cartItemId`);
                cartItemId = it.cartItemId;
            }
            bouquets.push({
                cartItemId,
                quantity: it.quantity,
                imageUrl: sanitizeImageUrl(it.imageUrl),
                flowers: fl.value,
                wrappingId,
                additionalItems: ad.value,
                message: msg.value,
            });
        } else {
            return fail(`${field}.kind`);
        }
    }
    const products = Array.from(productQty, ([productId, quantity]) => ({ productId, quantity }));

    // ---- customer
    const c = body.customer;
    if (!isPlainObject(c)) return fail('customer');
    const firstName = readText(c, 'firstName', LIMITS.NAME, { required: true });
    if (firstName.error) return fail('firstName', 'Zadejte prosím platné jméno.');
    const lastName = readText(c, 'lastName', LIMITS.NAME, { required: true });
    if (lastName.error) return fail('lastName', 'Zadejte prosím platné příjmení.');
    const emailRaw = readText(c, 'email', LIMITS.EMAIL, { required: true });
    const email = emailRaw.error ? '' : emailRaw.value.toLowerCase();
    if (emailRaw.error || !isValidEmail(email)) return fail('email', 'Zadejte prosím platný e-mail.');
    const phoneRaw = readText(c, 'phone', LIMITS.PHONE, { required: true });
    const phone = phoneRaw.error ? null : normalizePhone(phoneRaw.value);
    if (!phone) return fail('phone', 'Zadejte prosím platné telefonní číslo.');
    const note = readText(c, 'note', LIMITS.NOTE, { multiline: true });
    if (note.error) return fail('note', 'Poznámka je příliš dlouhá.');

    // ---- delivery
    const d = body.delivery;
    if (!isPlainObject(d)) return fail('delivery');
    let delivery;
    if (d.type === 'delivery') {
        if (!isValidDocId(d.zoneId)) return fail('zoneId', 'Vyberte prosím zónu doručení.');
        const a = d.address;
        if (!isPlainObject(a)) return fail('street', 'Vyplňte prosím adresu doručení.');
        const street = readText(a, 'street', LIMITS.STREET, { required: true });
        if (street.error) return fail('street', 'Vyplňte prosím ulici a číslo popisné.');
        const city = readText(a, 'city', LIMITS.CITY, { required: true });
        if (city.error) return fail('city', 'Vyplňte prosím město.');
        const pcRaw = readText(a, 'postalCode', 10, { required: true });
        const postalCode = pcRaw.error ? null : normalizePostalCode(pcRaw.value);
        if (!postalCode) return fail('postalCode', 'Zadejte prosím platné PSČ (5 číslic).');
        delivery = { type: 'delivery', zoneId: d.zoneId, address: { street: street.value, city: city.value, postalCode } };
    } else if (d.type === 'pickup') {
        if (!isValidDocId(d.storeId)) return fail('storeId', 'Vyberte prosím prodejnu.');
        delivery = { type: 'pickup', storeId: d.storeId };
    } else {
        return fail('deliveryType');
    }

    // ---- payment
    if (!isValidDocId(body.paymentMethodId)) return fail('paymentMethodId', 'Vyberte prosím způsob platby.');
    if (toMoney(body.expectedTotal) === null || roundMoney(body.expectedTotal) !== body.expectedTotal) {
        return fail('expectedTotal', 'Obnovte prosím stránku a zkontrolujte celkovou cenu.');
    }

    // ---- idempotency (optional UUID)
    let idempotencyKey = null;
    if (body.idempotencyKey !== undefined) {
        if (!isValidIdempotencyKey(body.idempotencyKey)) return fail('idempotencyKey');
        idempotencyKey = body.idempotencyKey.toLowerCase();
    }

    return {
        ok: true,
        value: {
            products,
            bouquets,
            customer: {
                firstName: firstName.value,
                lastName: lastName.value,
                email,
                phone,
                note: note.value,
            },
            delivery,
            paymentMethodId: body.paymentMethodId,
            expectedTotal: body.expectedTotal,
            idempotencyKey,
        },
    };
}

// ----------------------------------------------------------------- pricing

/** Цена к оплате всегда `price`; `discountPrice` — исходная зачёркнутая цена и не используется для оплаты. */
function effectiveProductPrice(product) {
    const price = toMoney(product && effectivePrice(product));
    return price !== null && price > 0 ? price : null;
}

/**
 * Проверка склада товара. stockQuantity не задан — склад не отслеживается.
 * Возвращает true, если можно продать `quantity` штук.
 */
function hasProductStock(product, quantity) {
    if (!product || product.inStock === false) return false;
    if (typeof product.stockQuantity === 'number') return product.stockQuantity >= quantity;
    return true;
}

/** Новый остаток после продажи, либо undefined, если склад не отслеживается. */
function nextStockQuantity(product, quantity) {
    if (typeof product.stockQuantity !== 'number') return undefined;
    return product.stockQuantity - quantity;
}

/** Нормализация документа из `flowers` как в bouquetFlowerService. */
function normalizeBouquetElement(data) {
    return {
        name: getDisplayName(data.name),
        price: toMoney(data.price),
        imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
        itemType: data.itemType !== undefined ? data.itemType : 'flower',
        forCustomBouquet: data.forCustomBouquet !== undefined ? data.forCustomBouquet : true,
        inStock: data.inStock,
        stockQuantity: data.stockQuantity,
    };
}

/**
 * Вычисляет обновление склада документа `flowers/{id}` после списания `demandQty` шт.
 * Для `flowers` значение stockQuantity: 0 (или отсутствие) означает «не отслеживается»
 * (безлимит), поэтому возвращается null и запись не делается.
 * Если после списания остаток становится 0, выставляется также inStock: false,
 * чтобы элемент не переключился обратно в «безлимит».
 */
function nextFlowerStockUpdate(flowerData, demandQty) {
    if (
        !flowerData ||
        typeof flowerData.stockQuantity !== 'number' ||
        !Number.isFinite(flowerData.stockQuantity) ||
        flowerData.stockQuantity <= 0
    ) {
        return null;
    }
    const next = flowerData.stockQuantity - demandQty;
    if (next <= 0) {
        return { stockQuantity: 0, inStock: false };
    }
    return { stockQuantity: next };
}

/**
 * Ищет элемент конструктора в коллекции `flowers/{id}`:
 * документ должен существовать, быть доступным и соответствовать нужному типу.
 * flowerDocs: Map<id, data | null> (null — документа нет).
 */
function resolveBouquetElement(id, itemType, quantity, flowerDocs) {
    const data = flowerDocs.get(id);
    if (!data) {
        throw new OrderError(409, MESSAGES.UNAVAILABLE, { productId: id });
    }
    const el = normalizeBouquetElement(data);
    if (el.itemType !== itemType) {
        throw new OrderError(409, MESSAGES.UNAVAILABLE, { productId: id });
    }
    if (el.forCustomBouquet === false || el.inStock === false || el.price === null) {
        throw new OrderError(409, MESSAGES.UNAVAILABLE, { productId: id });
    }
    // stockQuantity > 0 — лимит; 0 при «в наличии» — не отслеживается (как в CustomBouquet.tsx).
    if (typeof el.stockQuantity === 'number' && Number.isFinite(el.stockQuantity) && el.stockQuantity > 0 && quantity > el.stockQuantity) {
        throw new OrderError(409, MESSAGES.OUT_OF_STOCK, { productId: id });
    }
    return { id, name: el.name, price: el.price, imageUrl: el.imageUrl };
}

/** Проверяем состав и остатки, затем считаем один букет по ценам из Firestore. */
function priceBouquet(bouquet, flowerDocs, demand) {
    // demand — суммарный спрос по всем букетам заказа (bouquetElementDemand);
    // без него лимит склада проверяется только по этому букету.
    const need = (id, q) => (demand && demand.get(id)) || q;
    let firstImage = '';
    const flowers = bouquet.flowers.map(line => {
        const el = resolveBouquetElement(line.id, 'flower', need(line.id, line.quantity * bouquet.quantity), flowerDocs);
        if (!firstImage && el.imageUrl) firstImage = el.imageUrl;
        return { id: el.id, name: el.name, quantity: line.quantity, price: el.price };
    });
    let wrapping;
    let wrappingImage = '';
    if (bouquet.wrappingId) {
        const el = resolveBouquetElement(bouquet.wrappingId, 'wrapping', need(bouquet.wrappingId, bouquet.quantity), flowerDocs);
        wrappingImage = el.imageUrl;
        wrapping = { id: el.id, name: el.name, price: el.price };
    }
    const additionalItems = bouquet.additionalItems.map(line => {
        const el = resolveBouquetElement(line.id, 'addition', need(line.id, line.quantity * bouquet.quantity), flowerDocs);
        return { id: el.id, name: el.name, quantity: line.quantity, price: el.price };
    });
    const customBouquetData = { flowers, additionalItems, message: bouquet.message };
    if (wrapping) customBouquetData.wrapping = wrapping;
    return {
        unitPrice: bouquetTotal(customBouquetData),
        imageUrl: firstImage || wrappingImage || bouquet.imageUrl || '',
        customBouquetData,
    };
}

/** Суммарный спрос на элементы `flowers` по всем букетам (для проверки склада). */
function bouquetElementDemand(bouquets) {
    const demand = new Map();
    const add = (id, q) => demand.set(id, (demand.get(id) || 0) + q);
    for (const b of bouquets) {
        b.flowers.forEach(l => add(l.id, l.quantity * b.quantity));
        if (b.wrappingId) add(b.wrappingId, b.quantity);
        b.additionalItems.forEach(l => add(l.id, l.quantity * b.quantity));
    }
    return demand;
}

// ------------------------------------------------------------ order number

/** Дата YYYYMMDD по Europe/Prague (а не UTC). */
function pragueDateKey(date) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Prague',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(date);
    const get = type => parts.find(p => p.type === type).value;
    return `${get('year')}${get('month')}${get('day')}`;
}

function formatOrderNumber(dateKey, sequence) {
    return `KS-${dateKey}-${String(sequence).padStart(3, '0')}`;
}

// ------------------------------------------------------------------- emails

function formatKc(v) {
    return `${escapeHtml(v)} Kč`;
}

function deliveryDescription(order) {
    if (order.delivery.type === 'pickup') {
        return { label: 'Osobní odběr', address: order.delivery.zoneName };
    }
    const a = order.shippingAddress;
    return {
        label: `Doručení na adresu (${order.delivery.zoneName})`,
        address: `${a.street}, ${a.postalCode} ${a.city}`,
    };
}

function itemsHtml(order) {
    return order.items.map(item => {
        let line = `• ${escapeHtml(item.name)} × ${escapeHtml(item.quantity)} – ${formatKc(lineTotal(item))}`;
        if (item.isCustomBouquet && item.customBouquetData) {
            const b = item.customBouquetData;
            const parts = b.flowers.map(f => `${escapeHtml(f.name)} × ${escapeHtml(f.quantity)}`);
            parts.push(b.wrapping ? `obal: ${escapeHtml(b.wrapping.name)}` : 'bez balení');
            (b.additionalItems || []).forEach(a => parts.push(`${escapeHtml(a.name)} × ${escapeHtml(a.quantity)}`));
            line += `\n   (${parts.join(', ')})`;
            if (b.message) line += `\n   Vzkaz: ${escapeHtml(b.message)}`;
        }
        return line;
    }).join('\n');
}

function totalsHtml(order) {
    const fee = order.delivery.price;
    return `
              <p style="margin: 0 0 6px 0;">Mezisoučet: ${formatKc(order.subtotal)}</p>
              <p style="margin: 0 0 6px 0;">${order.delivery.type === 'pickup' ? 'Osobní odběr' : 'Doprava'}: ${fee > 0 ? formatKc(fee) : 'zdarma'}</p>
              <p style="font-size: 18px; font-weight: bold; margin: 0;">Celkem: ${formatKc(order.totalPrice)}</p>`;
}

function buildCustomerEmail(order) {
    const d = deliveryDescription(order);
    const name = `${order.customerInfo.firstName} ${order.customerInfo.lastName}`;
    return {
        subject: `Potvrzení objednávky #${order.orderNumber}`,
        html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #4CAF50, #8BC34A); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">🌸 Kvitko Sweet</h1>
          </div>

          <div style="padding: 30px; background: #f9f9f9;">
            <h2 style="color: #333;">Děkujeme za Vaši objednávku!</h2>
            <p>Dobrý den, ${escapeHtml(name)}!</p>
            <p>Vaše objednávka <strong>#${escapeHtml(order.orderNumber)}</strong> byla úspěšně přijata.</p>

            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #4CAF50;">📦 Položky objednávky:</h3>
              <pre style="font-family: inherit; white-space: pre-wrap;">${itemsHtml(order)}</pre>
              <hr style="border: none; border-top: 1px solid #eee; margin: 15px 0;">${totalsHtml(order)}
            </div>

            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #4CAF50;">${order.delivery.type === 'pickup' ? '🏪 Osobní odběr' : '🚚 Doručení'}:</h3>
              <p><strong>${escapeHtml(d.label)}</strong></p>
              <p>${escapeHtml(d.address)}</p>
            </div>

            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #4CAF50;">💳 Platba:</h3>
              <p>${escapeHtml(order.payment.methodName)}</p>
            </div>

            <p style="color: #666;">
              Brzy Vás budeme kontaktovat ohledně stavu Vaší objednávky.
            </p>

            <p style="color: #666;">
              S pozdravem,<br>
              <strong>Tým Kvitko Sweet</strong>
            </p>
          </div>

          <div style="background: #333; color: white; padding: 20px; text-align: center; font-size: 12px;">
            <p style="margin: 0;">Kvitko Sweet - Květinové studio</p>
            <p style="margin: 5px 0 0 0;">
              <a href="https://kvitko-sweet.netlify.app" style="color: #8BC34A;">kvitko-sweet.netlify.app</a>
            </p>
          </div>
        </div>
      `,
    };
}

function buildShopEmail(order) {
    const d = deliveryDescription(order);
    const ci = order.customerInfo;
    return {
        subject: `🆕 Nová objednávka #${order.orderNumber}`,
        html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #ff9800; padding: 20px; text-align: center;">
            <h1 style="color: white; margin: 0;">📦 Nová objednávka!</h1>
          </div>

          <div style="padding: 20px; background: #fff3e0;">
            <h2>Objednávka #${escapeHtml(order.orderNumber)}</h2>
            <p><strong>Zákazník:</strong> ${escapeHtml(`${ci.firstName} ${ci.lastName}`)}</p>
            <p><strong>Email:</strong> ${escapeHtml(ci.email)}</p>
            <p><strong>Telefon:</strong> ${escapeHtml(ci.phone)}</p>
            <p><strong>Účet:</strong> ${order.userId === 'guest' ? 'host (bez přihlášení)' : 'registrovaný zákazník'}</p>

            <h3>Položky:</h3>
            <pre style="background: white; padding: 15px; border-radius: 5px; white-space: pre-wrap;">${itemsHtml(order)}</pre>
${totalsHtml(order)}

            <p><strong>Způsob převzetí:</strong> ${escapeHtml(d.label)}</p>
            <p><strong>Adresa:</strong> ${escapeHtml(d.address || 'N/A')}</p>
            <p><strong>Platba:</strong> ${escapeHtml(order.payment.methodName)}</p>
            ${ci.note ? `<p><strong>Poznámka:</strong> ${escapeHtml(ci.note)}</p>` : ''}

            <a href="https://kvitko-sweet.netlify.app/admin/orders"
               style="display: inline-block; background: #4CAF50; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin-top: 10px;">
              Zobrazit v admin panelu
            </a>
          </div>
        </div>
      `,
    };
}

module.exports = {
    LIMITS,
    IDEMPOTENCY_TTL_MS,
    RATE_LIMIT,
    HONEYPOT_FIELD,
    MESSAGES,
    COUNTRY,
    OrderError,
    escapeHtml,
    isValidEmail,
    normalizePhone,
    normalizePostalCode,
    isValidDocId,
    isValidIdempotencyKey,
    idempotencyDocId,
    orderRequestHash,
    sanitizeImageUrl,
    getDisplayName,
    validateOrderInput,
    isHoneypotTripped,
    effectiveProductPrice,
    hasProductStock,
    nextStockQuantity,
    nextFlowerStockUpdate,
    resolveBouquetElement,
    priceBouquet,
    bouquetElementDemand,
    roundMoney,
    computeDeliveryFee,
    orderTotals,
    pragueDateKey,
    formatOrderNumber,
    hashClientKey,
    evaluateRateLimit,
    buildCustomerEmail,
    buildShopEmail,
};
