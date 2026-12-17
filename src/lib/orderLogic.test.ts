// Тесты чистой серверной логики create-order (netlify/functions/_lib/orderLogic.cjs).
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const logic: any = require('../../netlify/functions/_lib/orderLogic.cjs');

const validBody = () => ({
  items: [{ kind: 'product', productId: 'prod1', quantity: 2 }],
  customer: {
    firstName: ' Jan ',
    lastName: 'Novák',
    email: 'Jan@Email.CZ',
    phone: '+420 123 456 789',
    note: 'Přání\r\nna kartičku',
  },
  delivery: {
    type: 'delivery',
    zoneId: 'zone1',
    address: { street: 'Květinová 123', city: 'Praha', postalCode: '11000' },
  },
  paymentMethodId: 'cash',
  expectedTotal: 599.90,
  company_fax: '',
});

describe('MESSAGES', () => {
  it('defines BLOCKED Czech message', () => {
    expect(logic.MESSAGES.BLOCKED).toBe('Váš účet je zablokován.');
  });
});

describe('validateOrderInput', () => {
  it('requires a valid confirmed amount in CZK', () => {
    for (const expectedTotal of [undefined, null, '100', -1, 0.001, Infinity, NaN]) {
      expect(logic.validateOrderInput({ ...validBody(), expectedTotal })).toMatchObject({
        ok: false, field: 'expectedTotal',
      });
    }
  });

  it('accepts and normalizes a valid delivery order', () => {
    const r = logic.validateOrderInput(validBody());
    expect(r.ok).toBe(true);
    expect(r.value.customer).toEqual({
      firstName: 'Jan',
      lastName: 'Novák',
      email: 'jan@email.cz',
      phone: '+420 123 456 789',
      note: 'Přání\nna kartičku',
    });
    expect(r.value.delivery.address.postalCode).toBe('110 00');
    expect(r.value.products).toEqual([{ productId: 'prod1', quantity: 2 }]);
    expect(r.value.idempotencyKey).toBeNull();
  });

  it('validates optional idempotencyKey (UUID)', () => {
    const uuid = '550E8400-E29B-41D4-A716-446655440000';
    const okRes = logic.validateOrderInput({ ...validBody(), idempotencyKey: uuid });
    expect(okRes.ok).toBe(true);
    expect(okRes.value.idempotencyKey).toBe(uuid.toLowerCase());

    for (const bad of ['', 'not-a-uuid', '550e8400e29b41d4a716446655440000', 123, null, {}]) {
      const r = logic.validateOrderInput({ ...validBody(), idempotencyKey: bad });
      expect(r).toEqual({ ok: false, error: logic.MESSAGES.INVALID, field: 'idempotencyKey' });
    }
  });

  it('does not require address for pickup', () => {
    const body = { ...validBody(), delivery: { type: 'pickup', storeId: 'store1' } };
    const r = logic.validateOrderInput(body);
    expect(r.ok).toBe(true);
    expect(r.value.delivery).toEqual({ type: 'pickup', storeId: 'store1' });
  });

  it('requires a store for pickup', () => {
    const r = logic.validateOrderInput({ ...validBody(), delivery: { type: 'pickup' } });
    expect(r).toMatchObject({ ok: false, field: 'storeId' });
  });

  it.each([
    [{ email: 'not-an-email' }, 'email'],
    [{ phone: '123' }, 'phone'],
    [{ firstName: '' }, 'firstName'],
    [{ lastName: 'x'.repeat(81) }, 'lastName'],
    [{ note: 'x'.repeat(1001) }, 'note'],
  ])('rejects invalid customer field %o', (patch, field) => {
    const body = validBody();
    body.customer = { ...body.customer, ...patch };
    expect(logic.validateOrderInput(body)).toMatchObject({ ok: false, field });
  });

  it('rejects bad PSČ and missing zone', () => {
    const b1 = validBody();
    b1.delivery.address.postalCode = '1100';
    expect(logic.validateOrderInput(b1)).toMatchObject({ ok: false, field: 'postalCode' });
    const b2 = validBody();
    (b2.delivery as { zoneId?: string }).zoneId = undefined;
    expect(logic.validateOrderInput(b2)).toMatchObject({ ok: false, field: 'zoneId' });
  });

  it('enforces quantity 1..99 (also after merging duplicates) and max lines', () => {
    for (const quantity of [0, 100, 1.5, '2', -1]) {
      const b = validBody();
      b.items = [{ kind: 'product', productId: 'p', quantity: quantity as number }];
      expect(logic.validateOrderInput(b).ok).toBe(false);
    }
    const dup = validBody();
    dup.items = [
      { kind: 'product', productId: 'p', quantity: 60 },
      { kind: 'product', productId: 'p', quantity: 40 },
    ];
    expect(logic.validateOrderInput(dup).ok).toBe(false);
    const merged = validBody();
    merged.items = [
      { kind: 'product', productId: 'p', quantity: 2 },
      { kind: 'product', productId: 'p', quantity: 3 },
    ];
    expect(logic.validateOrderInput(merged).value.products).toEqual([{ productId: 'p', quantity: 5 }]);
    const many = validBody();
    many.items = Array.from({ length: 31 }, (_, i) => ({ kind: 'product', productId: `p${i}`, quantity: 1 }));
    expect(logic.validateOrderInput(many).ok).toBe(false);
  });

  it('rejects empty cart, unknown kinds and unsafe ids', () => {
    expect(logic.validateOrderInput({ ...validBody(), items: [] })).toMatchObject({ ok: false, field: 'items' });
    expect(logic.validateOrderInput({ ...validBody(), items: [{ kind: 'gift', quantity: 1 }] }).ok).toBe(false);
    expect(logic.validateOrderInput({ ...validBody(), items: [{ kind: 'product', productId: 'a/b', quantity: 1 }] }).ok).toBe(false);
    expect(logic.validateOrderInput({ ...validBody(), items: [{ kind: 'product', productId: '..', quantity: 1 }] }).ok).toBe(false);
    expect(logic.validateOrderInput(null).ok).toBe(false);
    expect(logic.validateOrderInput([]).ok).toBe(false);
  });

  it('ignores client prices/status fields entirely', () => {
    const body = { ...validBody(), totalPrice: 1, status: 'delivered', userId: 'admin' };
    const r = logic.validateOrderInput(body);
    expect(r.ok).toBe(true);
    expect(r.value).not.toHaveProperty('totalPrice');
    expect(r.value).not.toHaveProperty('status');
    expect(r.value).not.toHaveProperty('userId');
  });

  it('validates custom bouquet items', () => {
    const body = validBody();
    body.items = [{
      kind: 'customBouquet',
      cartItemId: 'bouquet-abc',
      quantity: 1,
      imageUrl: 'javascript:alert(1)',
      bouquet: { flowers: [{ id: 'f1', quantity: 3 }], wrappingId: 'w1', additionalItems: [], message: 'Ahoj' },
    } as never];
    const r = logic.validateOrderInput(body);
    expect(r.ok).toBe(true);
    expect(r.value.bouquets[0]).toMatchObject({ cartItemId: 'bouquet-abc', imageUrl: '', wrappingId: 'w1', message: 'Ahoj' });

    const noFlowers = validBody();
    noFlowers.items = [{ kind: 'customBouquet', quantity: 1, bouquet: { flowers: [] } } as never];
    expect(logic.validateOrderInput(noFlowers).ok).toBe(false);

    // Flowers only: no wrappingId key and empty or omitted additionalItems
    const flowersOnlyEmptyAdditions = validBody();
    flowersOnlyEmptyAdditions.items = [{
      kind: 'customBouquet',
      quantity: 1,
      bouquet: { flowers: [{ id: 'f1', quantity: 3 }], additionalItems: [], message: '' },
    } as never];
    const rEmpty = logic.validateOrderInput(flowersOnlyEmptyAdditions);
    expect(rEmpty.ok).toBe(true);
    expect(rEmpty.value.bouquets[0]).toMatchObject({
      flowers: [{ id: 'f1', quantity: 3 }],
      wrappingId: null,
      additionalItems: [],
    });

    const flowersOnlyNoAdditionsKey = validBody();
    flowersOnlyNoAdditionsKey.items = [{
      kind: 'customBouquet',
      quantity: 1,
      bouquet: { flowers: [{ id: 'f1', quantity: 2 }] },
    } as never];
    const rOmitted = logic.validateOrderInput(flowersOnlyNoAdditionsKey);
    expect(rOmitted.ok).toBe(true);
    expect(rOmitted.value.bouquets[0]).toMatchObject({
      flowers: [{ id: 'f1', quantity: 2 }],
      wrappingId: null,
      additionalItems: [],
    });
  });
});

describe('honeypot (company_fax)', () => {
  it('trips on non-empty string or truthy non-string in company_fax and ignores website', () => {
    expect(logic.isHoneypotTripped({ company_fax: '' })).toBe(false);
    expect(logic.isHoneypotTripped({ company_fax: '   ' })).toBe(false);
    expect(logic.isHoneypotTripped({ company_fax: null })).toBe(false);
    expect(logic.isHoneypotTripped({ company_fax: undefined })).toBe(false);
    expect(logic.isHoneypotTripped({ company_fax: false })).toBe(false);
    expect(logic.isHoneypotTripped({ company_fax: 0 })).toBe(false);
    expect(logic.isHoneypotTripped({})).toBe(false);
    expect(logic.isHoneypotTripped(null)).toBe(false);
    expect(logic.isHoneypotTripped('company_fax')).toBe(false);
    expect(logic.isHoneypotTripped({ website: 'http://spam.example' })).toBe(false);

    expect(logic.isHoneypotTripped({ company_fax: 'http://spam' })).toBe(true);
    expect(logic.isHoneypotTripped({ company_fax: 123 })).toBe(true);
    expect(logic.isHoneypotTripped({ company_fax: true })).toBe(true);
    expect(logic.isHoneypotTripped({ company_fax: {} })).toBe(true);
    expect(logic.isHoneypotTripped({ company_fax: [] })).toBe(true);
  });
});

describe('idempotency helpers', () => {
  it('validates UUID format', () => {
    expect(logic.isValidIdempotencyKey('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(logic.isValidIdempotencyKey('550E8400-E29B-41D4-A716-446655440000')).toBe(true);
    expect(logic.isValidIdempotencyKey('not-a-uuid')).toBe(false);
    expect(logic.isValidIdempotencyKey('')).toBe(false);
    expect(logic.isValidIdempotencyKey(null)).toBe(false);
  });

  it('computes deterministic 64-hex sha256 doc id scoped by user/ip and salt', () => {
    const key = '550e8400-e29b-41d4-a716-446655440000';
    const d1 = logic.idempotencyDocId('uid:u1', key, 'salt');
    const d2 = logic.idempotencyDocId('uid:u1', key, 'salt');
    const d3 = logic.idempotencyDocId('ip:1.2.3.4', key, 'salt');
    const d4 = logic.idempotencyDocId('uid:u1', key, 'other-salt');
    expect(d1).toMatch(/^[0-9a-f]{64}$/);
    expect(d1).toBe(d2);
    expect(d1).not.toBe(d3);
    expect(d1).not.toBe(d4);
    expect(d1).not.toContain(key);
  });
});

describe('product pricing and stock', () => {
  it('charges price and ignores discountPrice (discountPrice is the original price)', () => {
    expect(logic.effectiveProductPrice({ price: 500 })).toBe(500);
    expect(logic.effectiveProductPrice({ price: 500, discountPrice: 400 })).toBe(500);
    expect(logic.effectiveProductPrice({ price: 450, discountPrice: 600 })).toBe(450);
    expect(logic.effectiveProductPrice({ price: 500, discountPrice: 0 })).toBe(500);
    expect(logic.effectiveProductPrice({ price: '500' })).toBeNull();
    expect(logic.effectiveProductPrice({ price: -1 })).toBeNull();
    expect(logic.effectiveProductPrice({ price: 0 })).toBeNull();
    expect(logic.effectiveProductPrice({ price: 0, discountPrice: 400 })).toBeNull();
    expect(logic.effectiveProductPrice({ price: NaN })).toBeNull();
  });

  it('checks stock: untracked, tracked, inStock=false', () => {
    expect(logic.hasProductStock({ inStock: true }, 99)).toBe(true);
    expect(logic.hasProductStock({ inStock: true, stockQuantity: 2 }, 2)).toBe(true);
    expect(logic.hasProductStock({ inStock: true, stockQuantity: 2 }, 3)).toBe(false);
    expect(logic.hasProductStock({ inStock: true, stockQuantity: 0 }, 1)).toBe(false);
    expect(logic.hasProductStock({ inStock: false }, 1)).toBe(false);
    expect(logic.nextStockQuantity({ stockQuantity: 5 }, 2)).toBe(3);
    expect(logic.nextStockQuantity({}, 2)).toBeUndefined();
  });
});

describe('custom bouquet pricing and flower stock', () => {
  const docs = new Map<string, unknown>([
    ['f1', { name: { cs: 'Růže' }, price: 40, itemType: 'flower', inStock: true, stockQuantity: 0, imageUrl: 'https://x/r.webp' }],
    ['f2', { name: 'Tulipán', price: 35, itemType: 'flower', inStock: true, stockQuantity: 5 }],
    ['w1', { name: 'Papír', price: 60, itemType: 'wrapping' }],
    ['a1', { name: { cs: 'Svíčka' }, price: 150, itemType: 'addition', stockQuantity: 2 }],
    ['off', { name: 'Off', price: 10, inStock: false }],
    ['1', null],
  ]);

  it('does not export STATIC_BOUQUET_ITEMS fallback', () => {
    expect(logic.STATIC_BOUQUET_ITEMS).toBeUndefined();
  });

  it('prices one bouquet using the catalog values for flowers, wrapping and additions', () => {
    const r = logic.priceBouquet({
      quantity: 1, imageUrl: '', message: 'Hi',
      flowers: [{ id: 'f1', quantity: 3 }, { id: 'f2', quantity: 2 }],
      wrappingId: 'w1',
      additionalItems: [{ id: 'a1', quantity: 1 }],
    }, docs);
    // 3×40 + 2×35 + 60 + 150
    expect(r.unitPrice).toBe(400);
    expect(r.imageUrl).toBe('https://x/r.webp');
    expect(r.customBouquetData.flowers[0]).toEqual({ id: 'f1', name: 'Růže', quantity: 3, price: 40 });
    expect(r.customBouquetData.wrapping).toEqual({ id: 'w1', name: 'Papír', price: 60 });
    expect(r.customBouquetData.message).toBe('Hi');
  });

  it('prices a flowers-only bouquet without wrapping or additions and tracks flower-only demand', () => {
    const flowersOnlyDocs = new Map<string, unknown>([
      ['f1', { name: { cs: 'Růže' }, price: 40, itemType: 'flower', inStock: true, stockQuantity: 10, imageUrl: 'https://x/r.webp' }],
    ]);
    const bouquet = {
      quantity: 2, imageUrl: '', message: '',
      flowers: [{ id: 'f1', quantity: 3 }],
      wrappingId: null,
      additionalItems: [] as unknown[],
    };
    const demand = logic.bouquetElementDemand([bouquet]);
    expect(Array.from(demand.entries())).toEqual([['f1', 6]]);

    const r = logic.priceBouquet(bouquet, flowersOnlyDocs, demand);
    expect(r.unitPrice).toBe(120);
    expect(r.customBouquetData).toEqual({
      flowers: [{ id: 'f1', name: 'Růže', quantity: 3, price: 40 }],
      additionalItems: [],
      message: '',
    });
    expect(r.customBouquetData).not.toHaveProperty('wrapping');
  });

  it('rejects missing legacy id "1" with 409 UNAVAILABLE instead of static fallback', () => {
    const base = { quantity: 1, imageUrl: '', message: '', additionalItems: [] as unknown[], wrappingId: null };
    try {
      logic.priceBouquet({ ...base, flowers: [{ id: '1', quantity: 2 }] }, docs);
      expect.unreachable('Expected OrderError for missing legacy id');
    } catch (err) {
      expect(err).toBeInstanceOf(logic.OrderError);
      expect((err as { statusCode: number }).statusCode).toBe(409);
      expect((err as { extra: { productId: string } }).extra).toEqual({ productId: '1' });
    }
  });

  it('rejects unavailable, wrong-type, unknown or over-stock elements (including merged demand across bouquets)', () => {
    const base = { quantity: 1, imageUrl: '', message: '', additionalItems: [] as unknown[], wrappingId: null };
    expect(() => logic.priceBouquet({ ...base, flowers: [{ id: 'off', quantity: 1 }] }, docs)).toThrow(logic.OrderError);
    expect(() => logic.priceBouquet({ ...base, flowers: [{ id: 'w1', quantity: 1 }] }, docs)).toThrow(logic.OrderError);
    expect(() => logic.priceBouquet({ ...base, flowers: [{ id: 'nope', quantity: 1 }] }, new Map())).toThrow(logic.OrderError);

    // Two bouquets each requesting 3× f2 (stock 5) -> merged demand 6 -> 409 OUT_OF_STOCK
    const b1 = { ...base, flowers: [{ id: 'f2', quantity: 3 }] };
    const b2 = { ...base, flowers: [{ id: 'f2', quantity: 3 }] };
    const demand = logic.bouquetElementDemand([b1, b2]);
    expect(demand.get('f2')).toBe(6);
    try {
      logic.priceBouquet(b1, docs, demand);
      expect.unreachable('Expected OrderError for merged over-stock');
    } catch (err) {
      expect(err).toBeInstanceOf(logic.OrderError);
      expect((err as { statusCode: number; userMessage: string }).statusCode).toBe(409);
      expect((err as { userMessage: string }).userMessage).toBe(logic.MESSAGES.OUT_OF_STOCK);
    }
  });

  it('nextFlowerStockUpdate handles untracked, partial decrement, and reaching zero', () => {
    expect(logic.nextFlowerStockUpdate(null, 1)).toBeNull();
    expect(logic.nextFlowerStockUpdate({ inStock: true }, 2)).toBeNull();
    expect(logic.nextFlowerStockUpdate({ inStock: true, stockQuantity: 0 }, 2)).toBeNull();
    expect(logic.nextFlowerStockUpdate({ stockQuantity: -5 }, 1)).toBeNull();
    expect(logic.nextFlowerStockUpdate({ stockQuantity: Number.NaN }, 1)).toBeNull();
    expect(logic.nextFlowerStockUpdate({ stockQuantity: Number.POSITIVE_INFINITY }, 1)).toBeNull();

    expect(logic.nextFlowerStockUpdate({ stockQuantity: 5, inStock: true }, 2)).toEqual({ stockQuantity: 3 });
    expect(logic.nextFlowerStockUpdate({ stockQuantity: 2, inStock: true }, 2)).toEqual({ stockQuantity: 0, inStock: false });
    expect(logic.nextFlowerStockUpdate({ stockQuantity: 1, inStock: true }, 3)).toEqual({ stockQuantity: 0, inStock: false });
  });
});

describe('computeDeliveryFee', () => {
  const zone = { price: 150, freeOver: 1500 };
  it('pickup is free', () => expect(logic.computeDeliveryFee('pickup', zone, 10)).toBe(0));
  it('charges zone price under freeOver', () => expect(logic.computeDeliveryFee('delivery', zone, 1499)).toBe(150));
  it('free at or over freeOver', () => expect(logic.computeDeliveryFee('delivery', zone, 1500)).toBe(0));
  it('no freeOver → always price', () => expect(logic.computeDeliveryFee('delivery', { price: 99 }, 99999)).toBe(99));
  it('missing zone → 0', () => expect(logic.computeDeliveryFee('delivery', null, 100)).toBe(0));
});

describe('order number (Europe/Prague)', () => {
  it('uses Prague date, not UTC', () => {
    // 2026-11-29 23:30 UTC = 2026-11-30 00:30 v Praze (CET, UTC+1)
    expect(logic.pragueDateKey(new Date('2026-11-29T23:30:00Z'))).toBe('20261130');
    // 2026-07-14 22:15 UTC = 2026-07-15 00:15 (CEST, UTC+2)
    expect(logic.pragueDateKey(new Date('2026-07-14T22:15:00Z'))).toBe('20260715');
    expect(logic.pragueDateKey(new Date('2026-07-14T21:59:00Z'))).toBe('20260714');
  });
  it('formats KS-YYYYMMDD-NNN', () => {
    expect(logic.formatOrderNumber('20261130', 1)).toBe('KS-20261130-001');
    expect(logic.formatOrderNumber('20261130', 42)).toBe('KS-20261130-042');
    expect(logic.formatOrderNumber('20261130', 1234)).toBe('KS-20261130-1234');
  });
});

describe('rate limit (re-exported from orderLogic)', () => {
  const W = logic.RATE_LIMIT.WINDOW_MS;
  it('allows 5 per window, then blocks, then resets', () => {
    let state: { count: number; windowStart: number } | null = null;
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) {
      const r: { allowed: boolean; next: { count: number; windowStart: number } } = logic.evaluateRateLimit(state, t0 + i);
      expect(r.allowed).toBe(true);
      state = r.next;
    }
    expect(logic.evaluateRateLimit(state, t0 + 10).allowed).toBe(false);
    expect(logic.evaluateRateLimit(state, t0 + W).allowed).toBe(true);
  });
  it('hashes IPs (no raw IP in doc id)', () => {
    const h = logic.hashClientKey('1.2.3.4', 'salt');
    expect(h).toMatch(/^[0-9a-f]{40}$/);
    expect(h).not.toContain('1.2.3.4');
    expect(logic.hashClientKey('1.2.3.4', 'salt')).toBe(h);
  });
});

describe('emails', () => {
  const order = {
    orderNumber: 'KS-20261130-001',
    userId: 'guest',
    items: [{ id: 'p', name: '<b>Růže</b>', price: 100, quantity: 2 }],
    subtotal: 200,
    totalPrice: 350,
    delivery: { type: 'delivery', zoneId: 'z', zoneName: 'Praha 1', price: 150 },
    shippingAddress: { street: 'Květinová 1', city: 'Praha', postalCode: '110 00', country: 'Česká republika' },
    customerInfo: { firstName: 'Jan', lastName: 'Novák', email: 'jan@x.cz', phone: '+420123456789', note: '<script>' },
    payment: { methodId: 'cash', methodName: 'Hotově' },
  };
  it('escapes HTML and includes fee line', () => {
    const c = logic.buildCustomerEmail(order);
    expect(c.subject).toContain('KS-20261130-001');
    expect(c.html).toContain('&lt;b&gt;Růže&lt;/b&gt;');
    expect(c.html).not.toContain('<b>Růže</b>');
    expect(c.html).toContain('Doprava: 150 Kč');
    expect(c.html).toContain('Celkem: 350 Kč');
    const s = logic.buildShopEmail(order);
    expect(s.html).toContain('&lt;script&gt;');
    expect(s.html).not.toContain('<script>');
  });
  it('shows pickup store address', () => {
    const pickup = {
      ...order,
      delivery: { type: 'pickup', zoneId: 's', zoneName: 'Prodejna - Hlavní 5, Praha', price: 0 },
    };
    const c = logic.buildCustomerEmail(pickup);
    expect(c.html).toContain('Osobní odběr');
    expect(c.html).toContain('Prodejna - Hlavní 5, Praha');
    expect(c.html).toContain('Osobní odběr: zdarma');
    expect(c.html).not.toContain('🚚 Doručení');
  });
  it('prints bez balení for a custom bouquet without wrapping and obal: NAME when wrapped', () => {
    const bareOrder = {
      ...order,
      items: [{
        id: 'b1', name: 'Vlastní kytice', price: 120, quantity: 1, isCustomBouquet: true,
        customBouquetData: {
          flowers: [{ id: 'f1', name: 'Růže', quantity: 3, price: 40 }],
          additionalItems: [],
          message: '',
        },
      }],
    };
    expect(logic.buildCustomerEmail(bareOrder).html).toContain('(Růže × 3, bez balení)');
    expect(logic.buildShopEmail(bareOrder).html).toContain('(Růže × 3, bez balení)');

    const wrappedOrder = {
      ...order,
      items: [{
        id: 'b2', name: 'Vlastní kytice', price: 180, quantity: 1, isCustomBouquet: true,
        customBouquetData: {
          flowers: [{ id: 'f1', name: 'Růže', quantity: 3, price: 40 }],
          wrapping: { id: 'w1', name: 'Papír', price: 60 },
          additionalItems: [],
          message: '',
        },
      }],
    };
    const wrappedHtml = logic.buildCustomerEmail(wrappedOrder).html;
    expect(wrappedHtml).toContain('(Růže × 3, obal: Papír)');
    expect(wrappedHtml).not.toContain('bez balení');
  });
});
