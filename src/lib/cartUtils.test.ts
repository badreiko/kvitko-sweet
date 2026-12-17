import { describe, it, expect } from 'vitest';
import { addCartItems, changeQuantity, clampQuantity, productLimit, remainingQuantity, sanitizeGuestCart, MAX_ITEM_QUANTITY } from './cartUtils';

const item = { id: 'rose', price: 100, quantity: 2, name: 'Růže', imageUrl: '/rose.jpg' };

describe('product stock limits', () => {
  it('accounts for quantities already in the cart and the server cap', () => {
    expect(productLimit({ inStock: false, stockQuantity: 5 })).toBe(0);
    expect(productLimit({ stockQuantity: 0 })).toBe(0);
    expect(productLimit({ stockQuantity: 400 })).toBe(99);
    expect(productLimit({})).toBe(99);
    expect(remainingQuantity(3, 2)).toBe(1);
    expect(remainingQuantity(3, 4)).toBe(0);
  });

  it('adds multiple units together or rejects the entire addition, including repeated clicks', () => {
    const product = { ...item, stockQuantity: 4 };
    const first = addCartItems([], product, 2);
    expect(first[0].quantity).toBe(2);
    expect(addCartItems(first, product, 3)).toBe(first);
    const second = addCartItems(first, product, 2);
    expect(second[0].quantity).toBe(4);
    expect(addCartItems(second, product, 1)).toBe(second);
    expect(addCartItems([], { ...product, stockQuantity: 0 }, 1)).toEqual([]);
    expect(addCartItems([], product, 0)).toEqual([]);
    expect(addCartItems([], product, 1.5)).toEqual([]);
  });

  it('blocks increases in saved carts but still allows reducing a stale quantity', () => {
    const [saved] = sanitizeGuestCart(JSON.stringify([{ ...item, stockQuantity: 1 }]));
    expect(changeQuantity(saved, 3)).toBe(saved);
    expect(changeQuantity(saved, 1).quantity).toBe(1);
    expect(changeQuantity({ ...item, stockQuantity: 3 }, 3).quantity).toBe(3);
  });
});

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
