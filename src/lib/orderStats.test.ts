import { describe, expect, it } from 'vitest';
import type { Order } from '../firebase/services/orderService';
import { computeOrderStats, getStartOfWeekMonday } from './orderStats';

describe('getStartOfWeekMonday', () => {
  it.each([
    [new Date(2026, 10, 23, 15, 42, 19, 123), new Date(2026, 10, 23)],
    [new Date(2026, 10, 25, 15), new Date(2026, 10, 23)],
    [new Date(2026, 10, 29, 23, 59), new Date(2026, 10, 23)],
    [new Date(2026, 11, 2, 10), new Date(2026, 10, 30)],
    [new Date(2027, 0, 1, 10), new Date(2026, 11, 28)]
  ])('returns Monday at midnight for %s', (now, expected) => {
    const original = now.getTime();
    expect(getStartOfWeekMonday(now)).toEqual(expected);
    expect(now.getTime()).toBe(original);
  });
});

const order = (status: Order['status'], createdAt: Date, totalPrice: number): Order => ({
  id: `${status}-${createdAt.getTime()}`, orderNumber: '', userId: '', items: [],
  status, createdAt, totalPrice
});

describe('computeOrderStats', () => {
  it('counts every status and includes only delivered orders in revenue buckets', () => {
    const now = new Date(2026, 11, 2, 18);
    const orders = [
      order('delivered', new Date(2026, 11, 2), 100),
      order('delivered', new Date(2026, 11, 1), 200),
      order('delivered', new Date(2026, 10, 30), 300),
      order('delivered', new Date(2026, 10, 29, 23, 59), 400),
      order('pending', now, 1000), order('processing', now, 2000),
      order('ready', now, 3000), order('ready', now, 4000),
      order('shipped', now, 5000), order('cancelled', now, 6000)
    ];
    expect(computeOrderStats(orders, now)).toEqual({
      totalOrders: 10, pendingOrders: 1, processingOrders: 1, readyOrders: 2,
      shippedOrders: 1, deliveredOrders: 4, cancelledOrders: 1,
      totalRevenue: 1000, todayRevenue: 100, weekRevenue: 600, monthRevenue: 300
    });
  });

  it('keeps Sunday in the preceding Monday week', () => {
    const now = new Date(2026, 10, 29, 18);
    expect(computeOrderStats([
      order('delivered', new Date(2026, 10, 23), 100),
      order('delivered', new Date(2026, 10, 22, 23, 59), 200)
    ], now).weekRevenue).toBe(100);
  });

  it('returns zero counts and revenue for no orders', () => {
    expect(Object.values(computeOrderStats([], new Date(2026, 10, 29))))
      .toEqual(Array(11).fill(0));
  });
});
