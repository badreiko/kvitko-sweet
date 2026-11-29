import { describe, it, expect } from 'vitest';
import { clampQuantity, sanitizeGuestCart, MAX_ITEM_QUANTITY } from './cartUtils';

const item = { id: 'rose', price: 100, quantity: 2, name: 'Růže', imageUrl: '/rose.jpg' };

describe('clampQuantity', () => {
  it.each([[0, 1], [-5, 1], [150, 99], [99, 99], [2, 2], [2.9, 2],
    [NaN, 1], [Infinity, 99], [-Infinity, 1]])('clamps %s to %s', (input, expected) => {
    expect(clampQuantity(input)).toBe(expected);
  });
  it('exports the maximum', () => expect(MAX_ITEM_QUANTITY).toBe(99));
});

describe('sanitizeGuestCart', () => {
  it('keeps valid products and their metadata without mutation', () => {
    const product = { ...item, isCustomBouquet: true, customBouquetData: { flowers: [] } };
    expect(sanitizeGuestCart(JSON.stringify([product]))).toEqual([product]);
    expect(sanitizeGuestCart([product])[0]).not.toBe(product);
    expect(product.quantity).toBe(2);
  });
  it.each([null, {}, 42, 'null', '{}', 'broken JSON'])('rejects non-array input %s', input => {
    expect(sanitizeGuestCart(input)).toEqual([]);
  });
  it.each([null, [], 'rose', 42, { ...item, id: undefined }, { ...item, id: 1 },
    ...[0, -1, NaN, Infinity, '100', undefined].map(price => ({ ...item, price })),
    ...[1.5, NaN, Infinity, '2', undefined].map(quantity => ({ ...item, quantity }))
  ])('drops invalid entries %s while retaining valid ones', invalid => {
    expect(sanitizeGuestCart([invalid, item])).toEqual([item]);
  });
  it('clamps integer quantities and supplies missing display fields', () => {
    expect(sanitizeGuestCart([{ id: 'a', price: 1, quantity: 0 },
      { ...item, quantity: 150 }])).toEqual([
      { id: 'a', price: 1, quantity: 1, name: '', imageUrl: '' },
      { ...item, quantity: 99 },
    ]);
  });
});
