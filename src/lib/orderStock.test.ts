import { describe, expect, it } from 'vitest';
import type { OrderItem } from '@/firebase/services/orderService';
import { orderDemand, stockMovementFor, type StockDebit } from './orderStock';

const validItems: OrderItem[] = [
  { id: 'vase', name: 'Vase', price: 100, quantity: 2 },
];

const brokenItems: OrderItem[] = [
  { id: '', name: 'Broken', price: 0, quantity: 0 },
  { id: 'custom', name: 'Bouquet', price: 500, quantity: 1, isCustomBouquet: true },
];

const recordedDebits: StockDebit[] = [
  { collection: 'products', id: 'vase', quantity: 2 },
];

describe('stockMovementFor', () => {
  it('returns no movement and does not throw when cancelling an untracked legacy order with broken items', () => {
    expect(stockMovementFor({ status: 'pending', items: brokenItems }, 'cancelled')).toEqual({ kind: 'none' });
  });

  it('restores recorded debits when cancelling a tracked order', () => {
    expect(
      stockMovementFor({ status: 'pending', stockDebits: recordedDebits, items: validItems }, 'cancelled'),
    ).toEqual({ kind: 'restore', lines: recordedDebits });
  });

  it('returns nothing to restore when cancelling a tracked order with empty stockDebits', () => {
    expect(
      stockMovementFor({ status: 'processing', stockDebits: [], items: validItems }, 'cancelled'),
    ).toEqual({ kind: 'none' });
  });

  it('re-derives demand from items when reopening a tracked order', () => {
    expect(
      stockMovementFor({ status: 'cancelled', stockDebits: [], items: validItems }, 'pending'),
    ).toEqual({ kind: 'charge', lines: [{ collection: 'products', id: 'vase', quantity: 2 }] });
  });

  it('returns no movement when reopening an untracked legacy order', () => {
    expect(stockMovementFor({ status: 'cancelled', items: validItems }, 'pending')).toEqual({ kind: 'none' });
  });

  it('returns no movement when cancellation state does not change', () => {
    expect(
      stockMovementFor({ status: 'pending', stockDebits: recordedDebits, items: validItems }, 'processing'),
    ).toEqual({ kind: 'none' });
    expect(
      stockMovementFor({ status: 'pending', stockDebits: recordedDebits, items: validItems }, undefined),
    ).toEqual({ kind: 'none' });
    expect(
      stockMovementFor({ status: 'cancelled', stockDebits: recordedDebits, items: validItems }, 'cancelled'),
    ).toEqual({ kind: 'none' });
  });
});

describe('orderDemand', () => {
  it('returns only flower debits for a flowers-only custom bouquet without wrapping or additions', () => {
    const items: OrderItem[] = [
      {
        id: 'b1', name: 'Vlastní kytice', price: 120, quantity: 2, isCustomBouquet: true,
        customBouquetData: {
          flowers: [{ id: 'rose', name: 'Růže', price: 40, quantity: 3 }],
          additionalItems: [],
        },
      },
      {
        id: 'b2', name: 'Vlastní kytice', price: 35, quantity: 1, isCustomBouquet: true,
        customBouquetData: {
          flowers: [{ id: 'tulip', name: 'Tulipán', price: 35, quantity: 1 }],
        },
      },
    ];
    expect(orderDemand(items)).toEqual([
      { collection: 'flowers', id: 'rose', quantity: 6 },
      { collection: 'flowers', id: 'tulip', quantity: 1 },
    ]);
  });
});
