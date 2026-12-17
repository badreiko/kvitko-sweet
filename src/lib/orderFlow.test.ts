import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOrder, updateOrder, updateOrderStatus, type CreateOrderRequest } from '@/firebase/services/orderService';
import { ItemType } from '@/firebase/services/bouquetFlowerService';
import { asBouquetOption, bouquetAddProblem, bouquetDraft, canReachBouquetStep, presetFlowers, selectQuantity, type BouquetOption } from './bouquetBuilder';
import { buildOrderRequest, type CheckoutForm } from './checkout';
import { bouquetTotal, orderTotals } from './pricing.mjs';

// Both SDKs use the same local documents. A failed transaction discards its writes.
type Data = Record<string, unknown>;
const docs = new Map<string, Data>();
const read = (path: string) => ({ exists: docs.has(path), data: () => docs.get(path) });
const ref = (collection: string, id = 'new') => ({
  id, path: collection + '/' + id, get: () => read(collection + '/' + id),
});
type Ref = ReturnType<typeof ref>;
function transaction(client: boolean) {
  const pending = new Map<string, Data>();
  const set = (r: Ref, value: Data) => pending.set(r.path, value);
  const tx = {
    get: (r: Ref) => client ? { ...read(r.path), exists: () => docs.has(r.path) } : read(r.path),
    getAll: (...refs: Ref[]) => refs.map(r => read(r.path)),
    set, create: set,
    update: (r: Ref, patch: Data) => set(r, { ...docs.get(r.path), ...patch }),
  };
  return async (fn: (value: typeof tx) => Promise<unknown>) => {
    const result = await fn(tx);
    pending.forEach((value, path) => docs.set(path, value));
    return result;
  };
}
vi.mock('@/firebase/config', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, collection: string, id: string) => ref(collection, id),
  serverTimestamp: Date.now,
  runTransaction: (_db: unknown, fn: Parameters<ReturnType<typeof transaction>>[0]) => transaction(true)(fn),
}));
const require = createRequire(import.meta.url);
const admin = require('../../netlify/functions/_lib/firebaseAdmin.cjs');
const { handler } = require('../../netlify/functions/create-order.cjs');

const request: CreateOrderRequest = {
  items: [
    { kind: 'product', productId: 'vase', quantity: 1 },
    { kind: 'customBouquet', cartItemId: 'custom', quantity: 2, bouquet: {
      flowers: [{ id: 'rose', quantity: 3 }], wrappingId: 'paper',
      additionalItems: [{ id: 'card', quantity: 1 }],
    } },
  ],
  customer: { firstName: 'Jan', lastName: 'Novák', email: 'jan@example.com', phone: '+420123456789' },
  delivery: { type: 'delivery', zoneId: 'local', address: { street: 'Květinová 1', city: 'Praha', postalCode: '11000' } },
  paymentMethodId: 'cash',
  idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
  expectedTotal: 470,
};

beforeEach(() => {
  docs.clear();
  docs.set('products/vase', { name: 'Vase', price: 100, stockQuantity: 3 });
  docs.set('flowers/rose', { name: 'Rose', price: 40, stockQuantity: 6 });
  docs.set('flowers/paper', { name: 'Paper', itemType: 'wrapping', price: 5, stockQuantity: 9 });
  docs.set('flowers/card', { name: 'Card', itemType: 'addition', price: 10, stockQuantity: 0 });
  docs.set('settings/general', { deliveryEnabled: true });
  docs.set('deliveryZones/local', { isActive: true, price: 100, freeOver: 500 });
  docs.set('paymentMethods/cash', { name: 'Cash' });
  vi.spyOn(admin, 'getAdmin').mockReturnValue({
    db: { collection: (name: string) => ({ doc: (id?: string) => ref(name, id) }),
      runTransaction: (fn: Parameters<ReturnType<typeof transaction>>[0]) => transaction(false)(fn) },
    FieldValue: { serverTimestamp: Date.now },
    Timestamp: { fromMillis: (ms: number) => ({ toMillis: () => ms }) },
  });
  vi.stubEnv('RESEND_API_KEY', '');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const result = await handler({ httpMethod: 'POST', headers: {}, body: init.body });
    return new Response(result.body, { status: result.statusCode });
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('checkout and admin inventory', () => {
  it('carries a preset from the bouquet builder through checkout to the server at the free-delivery threshold', async () => {
    const option = (id: string, itemType: ItemType, price: number, stockQuantity: number) => asBouquetOption({
      id, itemType, name: { cs: id }, price, stockQuantity, imageUrl: '/' + id + '.webp',
      type: '', color: '', createdAt: new Date(), forCustomBouquet: true,
    });
    const rose = option('rose', ItemType.FLOWER, 40.1, 3);
    const paper = option('paper', ItemType.WRAPPING, 5, 9);
    const card = option('card', ItemType.ADDITION, 10, 0);
    const draft = bouquetDraft({
      flowers: presetFlowers('missing:2,rose:8', [rose]),
      wrapping: paper,
      additionalItems: selectQuantity([], card, 2),
      message: 'Děkuji!',
    });
    expect(draft.totalPrice).toBe(145.3);
    expect(draft.data.flowers).toEqual([{ id: 'rose', name: 'rose', price: 40.1, quantity: 3 }]);
    expect(draft.imageUrl).toBe('/rose.webp');
    const cart = [
      { id: 'vase', name: 'Vase', price: 100, quantity: 1, imageUrl: '' },
      { id: 'custom', name: 'Kytice', price: draft.totalPrice, quantity: 2, imageUrl: draft.imageUrl || '',
        isCustomBouquet: true, customBouquetData: draft.data },
    ];
    const zone = { price: 100, freeOver: 390.6 };
    const totals = orderTotals(cart, 'delivery', zone);
    expect(totals).toEqual({ subtotal: 390.6, deliveryFee: 0, totalPrice: 390.6 });
    const form: CheckoutForm = {
      customerInfo: { ...request.customer, street: 'Květinová 1', city: 'Praha', postalCode: '11000', note: '' },
      deliveryType: 'delivery', selectedZone: 'local', selectedStore: '', selectedPayment: 'cash',
      companyFax: '', termsAccepted: true,
    };
    const payload = buildOrderRequest(form, cart, totals.totalPrice, '550e8400-e29b-41d4-a716-446655440000');
    expect(payload.items[1].bouquet).toEqual({
      flowers: [{ id: 'rose', quantity: 3 }], wrappingId: 'paper',
      additionalItems: [{ id: 'card', quantity: 2 }], message: 'Děkuji!',
    });
    expect(payload.items[0]).not.toHaveProperty('price');
    docs.set('deliveryZones/local', { ...zone, isActive: true });
    docs.set('flowers/rose', { name: 'Rose', price: 40.1, stockQuantity: 6 });
    const result = await createOrder(payload);
    expect(result.totalPrice).toBe(390.6);
    expect(docs.get('orders/new')?.delivery).toMatchObject({ price: 0 });
    expect(docs.get('flowers/rose')?.stockQuantity).toBe(0);
    expect(docs.get('flowers/paper')?.stockQuantity).toBe(7);
  });

  it.each([undefined, false, 'true'])('rejects delivery without explicit enablement (%s) before any writes', async enabled => {
    if (enabled === undefined) docs.delete('settings/general');
    else docs.set('settings/general', { deliveryEnabled: enabled });
    await expect(createOrder(request)).rejects.toMatchObject({ status: 400, field: 'deliveryType' });
    expect(docs.get('products/vase')?.stockQuantity).toBe(3);
    expect(docs.has('orders/new')).toBe(false);
  });

  it('supports free pickup with no delivery setting and rejects inactive stores', async () => {
    docs.delete('settings/general');
    const pickup: CreateOrderRequest = { ...request, expectedTotal: 370, delivery: { type: 'pickup', storeId: 'shop' } };
    docs.set('stores/shop', { isActive: false });
    await expect(createOrder(pickup)).rejects.toMatchObject({ status: 400, field: 'storeId' });
    docs.set('stores/shop', { isActive: true, name: 'Kvitko', address: 'Táborská 750/20', postalCode: '140 00', city: 'Praha 4-Nusle' });
    await expect(createOrder(pickup)).resolves.toMatchObject({ totalPrice: 370 });
    expect(docs.get('orders/new')?.delivery).toMatchObject({
      type: 'pickup', price: 0, zoneName: 'Kvitko - Táborská 750/20, 140 00 Praha 4-Nusle',
    });
  });

  it('rejects an inactive zone even when delivery is enabled', async () => {
    docs.set('deliveryZones/local', { isActive: false, price: 100 });
    await expect(createOrder(request)).rejects.toMatchObject({ status: 400, field: 'zoneId' });
  });

  it('replays a lost response after a network change and rejects edits without a second order', async () => {
    const original = { ...request, customer: { ...request.customer, note: 'A' } };
    const result = await createOrder(original);
    docs.delete('paymentMethods/cash');
    docs.set('settings/general', { deliveryEnabled: false });
    const replay = await handler({
      httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': '192.0.2.3' },
      body: JSON.stringify({ ...original, customer: { ...original.customer, note: '  A  ' } }),
    });
    expect(replay.statusCode).toBe(200);
    expect(JSON.parse(replay.body)).toEqual(result);
    for (const edit of [
      { customer: { ...original.customer, note: 'B' } },
      { delivery: { ...original.delivery, zoneId: 'other' } },
      { items: request.items.slice(0, 1) },
      { expectedTotal: 460 },
    ]) {
      await expect(createOrder({ ...original, ...edit })).rejects.toMatchObject({
        status: 409, field: 'idempotencyKey', message: expect.stringContaining(result.orderNumber),
      });
    }
    expect(docs.get('orders/new')?.customerInfo).toMatchObject({ note: 'A' });
    expect(docs.get('products/vase')?.stockQuantity).toBe(2);
    const counter = [...docs.entries()].find(([path]) => path.startsWith('orderCounters/'));
    expect(counter?.[1].last).toBe(1);
  });

  it('handles a previous receipt without a request hash conservatively', async () => {
    await createOrder(request);
    const record = [...docs.entries()].find(([path]) => path.startsWith('idempotency/'));
    if (!record) throw new Error('Missing idempotency record');
    delete record[1].requestHash;
    await expect(createOrder(request)).rejects.toMatchObject({ status: 409, field: 'idempotencyKey' });
  });

  it('requires reconfirmation on every price change before writing stock or order', async () => {
    await expect(createOrder({ ...request, expectedTotal: 400 })).rejects.toMatchObject({
      status: 409, quote: { totalPrice: 470, deliveryFee: 100 },
    });
    docs.set('deliveryZones/local', { isActive: true, price: 100, freeOver: 350 });
    await expect(createOrder(request)).rejects.toMatchObject({ quote: { totalPrice: 370, deliveryFee: 0 } });
    expect([...docs.keys()].some(path => /^(orders|orderCounters|idempotency)\//.test(path))).toBe(false);
    expect(docs.get('flowers/rose')?.stockQuantity).toBe(6);
    expect(docs.get('products/vase')?.stockQuantity).toBe(3);
    const confirmed = { ...request, expectedTotal: 370 };
    const result = await createOrder(confirmed);
    expect(result.totalPrice).toBe(370);
    expect(await createOrder(confirmed)).toEqual(result);
    expect(docs.get('products/vase')?.stockQuantity).toBe(2);
  });

  it('returns only debited stock once across both admin paths and reserves again on reopen', async () => {
    const { orderId } = await createOrder(request);
    expect(docs.get('flowers/rose')).toMatchObject({ stockQuantity: 0, inStock: false });
    expect(docs.get('orders/new')?.stockDebits).toHaveLength(3);
    await updateOrderStatus(orderId, 'cancelled');
    await updateOrder(orderId, { status: 'cancelled', paymentStatus: 'refunded' });
    expect(docs.get('products/vase')?.stockQuantity).toBe(3);
    expect(docs.get('flowers/rose')).toMatchObject({ stockQuantity: 6, inStock: true });
    expect(docs.get('flowers/paper')?.stockQuantity).toBe(9);
    expect(docs.get('flowers/card')?.stockQuantity).toBe(0);
    docs.set('flowers/rose', { stockQuantity: 5 });
    await expect(updateOrderStatus(orderId, 'pending')).rejects.toThrow('Нельзя восстановить');
    expect(docs.get('orders/new')?.status).toBe('cancelled');
    expect(docs.get('products/vase')?.stockQuantity).toBe(3);
    docs.set('flowers/rose', { stockQuantity: 6 });
    await updateOrder(orderId, { status: 'processing' });
    expect(docs.get('flowers/rose')).toMatchObject({ stockQuantity: 0, inStock: false });
    expect(docs.get('products/vase')?.stockQuantity).toBe(2);
    await updateOrder(orderId, { status: 'cancelled' });
    expect(docs.get('products/vase')?.stockQuantity).toBe(3);
  });

  it('allows flowers-only custom bouquets through builder steps, clearing wrapping, checkout and server stock', async () => {
    const option = (id: string, itemType: ItemType, price: number, stockQuantity: number) => asBouquetOption({
      id, itemType, name: { cs: id }, price, stockQuantity, imageUrl: '/' + id + '.webp',
      type: '', color: '', createdAt: new Date(), forCustomBouquet: true,
    });
    const rose = option('rose', ItemType.FLOWER, 40, 6);
    const paper = option('paper', ItemType.WRAPPING, 50, 9);
    const flowers = selectQuantity([], rose, 3);

    // Zero flowers blocks steps 2-4 and adding to cart
    expect(canReachBouquetStep(0, 1)).toBe(true);
    expect([2, 3, 4].map(s => canReachBouquetStep(0, s))).toEqual([false, false, false]);
    const emptyDraft = bouquetDraft({ flowers: [], wrapping: undefined, additionalItems: [], message: '' });
    expect(bouquetAddProblem(emptyDraft)).toBe('Nejprve vyberte květiny do kytice');

    // Flowers only reaches steps 2, 3 and 4 and can be added to cart without wrapping or additions
    expect([1, 2, 3, 4].map(s => canReachBouquetStep(flowers.length, s))).toEqual([true, true, true, true]);

    // Selecting a wrapping and then clearing it (undefined) removes it from draft and total
    let wrapping: BouquetOption | undefined = paper;
    const withWrapping = { flowers, wrapping, additionalItems: [], message: '' };
    expect(bouquetTotal(withWrapping)).toBe(170);
    expect(bouquetDraft(withWrapping).data.wrapping).toEqual({ id: 'paper', name: 'paper', price: 50 });

    wrapping = undefined;
    const withoutWrapping = { flowers, wrapping, additionalItems: [], message: '' };
    const draft = bouquetDraft(withoutWrapping);
    expect(bouquetTotal(withoutWrapping)).toBe(120);
    expect(draft.totalPrice).toBe(120);
    expect(draft.data.wrapping).toBeUndefined();
    expect(draft.data.additionalItems).toEqual([]);
    expect(bouquetAddProblem(draft)).toBeNull();

    // Checkout payload from a flowers-only bouquet has no wrappingId and empty additionalItems
    const cart = [{
      id: 'custom-bare', name: 'Vlastní kytice', price: draft.totalPrice, quantity: 2,
      imageUrl: draft.imageUrl || '', isCustomBouquet: true, customBouquetData: draft.data,
    }];
    const form: CheckoutForm = {
      customerInfo: { ...request.customer, street: 'Květinová 1', city: 'Praha', postalCode: '11000', note: '' },
      deliveryType: 'delivery', selectedZone: 'local', selectedStore: '', selectedPayment: 'cash',
      companyFax: '', termsAccepted: true,
    };
    const payload = buildOrderRequest(form, cart, 340, '550e8400-e29b-41d4-a716-446655440001');
    expect(payload.items[0].bouquet?.wrappingId).toBeUndefined();
    expect(payload.items[0].bouquet?.additionalItems).toEqual([]);
    const wire = JSON.parse(JSON.stringify(payload));
    expect(wire.items[0].bouquet).not.toHaveProperty('wrappingId');
    expect(wire.items[0].bouquet.additionalItems).toEqual([]);

    // Server accepts and prices the flowers-only order and debits only flowers
    docs.delete('flowers/paper');
    docs.delete('flowers/card');
    const result = await createOrder(payload);
    expect(result.totalPrice).toBe(340);
    expect(docs.get('flowers/rose')).toMatchObject({ stockQuantity: 0, inStock: false });
    expect(docs.get('orders/new')?.stockDebits).toEqual([{ collection: 'flowers', id: 'rose', quantity: 6 }]);
  });

  it('does not touch stock or write stockDebits when reopening or cancelling a legacy order', async () => {
    docs.set('orders/old', { status: 'cancelled', items: [{ id: 'vase', quantity: 2 }] });
    await updateOrderStatus('old', 'pending');
    expect(docs.get('products/vase')?.stockQuantity).toBe(3);
    expect(docs.get('orders/old')?.stockDebits).toBeUndefined();
    await updateOrderStatus('old', 'cancelled');
    expect(docs.get('products/vase')?.stockQuantity).toBe(3);
    expect(docs.get('orders/old')?.stockDebits).toBeUndefined();
  });

  it('rejects new orders with 503 during maintenance while still allowing idempotency replays', async () => {
    docs.set('settings/general', { deliveryEnabled: true, enableMaintenance: true });
    await expect(createOrder(request)).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining('údržby'),
    });
    expect(docs.has('orders/new')).toBe(false);
    expect(docs.get('products/vase')?.stockQuantity).toBe(3);

    docs.set('settings/general', { deliveryEnabled: true, enableMaintenance: false });
    const created = await createOrder(request);
    expect(created.totalPrice).toBe(470);
    expect(docs.get('products/vase')?.stockQuantity).toBe(2);

    docs.set('settings/general', { deliveryEnabled: true, enableMaintenance: true });
    const replayed = await createOrder(request);
    expect(replayed).toEqual(created);
    expect(docs.get('products/vase')?.stockQuantity).toBe(2);
  });

  it('rejects a custom bouquet order containing a flower with forCustomBouquet === false and accepts missing field', async () => {
    docs.set('flowers/rose', { name: 'Rose', price: 40, stockQuantity: 6, forCustomBouquet: false });
    await expect(createOrder(request)).rejects.toMatchObject({ status: 409 });
    expect(docs.has('orders/new')).toBe(false);
    expect(docs.get('products/vase')?.stockQuantity).toBe(3);
    expect(docs.get('flowers/rose')?.stockQuantity).toBe(6);

    // Missing forCustomBouquet field defaults to allowed
    docs.set('flowers/rose', { name: 'Rose', price: 40, stockQuantity: 6 });
    const accepted = await createOrder(request);
    expect(accepted.totalPrice).toBe(470);
    expect(docs.get('flowers/rose')?.stockQuantity).toBe(0);
  });
});
