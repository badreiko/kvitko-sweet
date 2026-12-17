import type { Order, OrderItem } from '@/firebase/services/orderService';

export type StockDebit = {
  collection: 'products' | 'flowers';
  id: string;
  quantity: number;
};

export class OrderStockError extends Error {}

// Used when reopening a tracked order to re-derive stock demand from its items.
export function orderDemand(items: OrderItem[]): StockDebit[] {
  const demand = new Map<string, StockDebit>();
  const add = (collection: StockDebit['collection'], id: string, quantity: number) => {
    if (!id || id.includes('/') || !Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new OrderStockError('Проверьте состав заказа. Не удалось определить количество товара.');
    }
    const key = collection + '/' + id;
    demand.set(key, { collection, id, quantity: (demand.get(key)?.quantity ?? 0) + quantity });
  };
  for (const item of items) {
    if (!item.isCustomBouquet) {
      add('products', item.id, item.quantity);
      continue;
    }
    const bouquet = item.customBouquetData;
    if (!bouquet?.flowers?.length) throw new OrderStockError('В заказе отсутствует состав букета.');
    for (const line of [...bouquet.flowers, ...(bouquet.additionalItems ?? [])]) {
      add('flowers', line.id, line.quantity * item.quantity);
    }
    if (bouquet.wrapping) add('flowers', bouquet.wrapping.id, item.quantity);
  }
  return [...demand.values()];
}

export type StockMovement =
  | { kind: 'none' }
  | { kind: 'restore'; lines: StockDebit[] }
  | { kind: 'charge'; lines: StockDebit[] };

// Orders without stockDebits predate server-side stock tracking: neither
// cancelling nor reopening them touches stock (keep stockDebits undefined).
// An empty stockDebits array is an explicit tracked history.
export function stockMovementFor(
  order: Pick<Order, 'status' | 'stockDebits' | 'items'>,
  nextStatus?: Order['status'],
): StockMovement {
  const wasCancelled = order.status === 'cancelled';
  const cancelling = (nextStatus ?? order.status) === 'cancelled';
  if (wasCancelled === cancelling || order.stockDebits === undefined) {
    return { kind: 'none' };
  }
  if (cancelling) {
    return order.stockDebits.length ? { kind: 'restore', lines: order.stockDebits } : { kind: 'none' };
  }
  return { kind: 'charge', lines: orderDemand(order.items) };
}

export function stockChange(
  debit: StockDebit,
  data: { stockQuantity?: number; inStock?: boolean } | undefined,
  cancelling: boolean,
) {
  const flower = debit.collection === 'flowers';
  const current = data?.stockQuantity;
  // An available flower with quantity 0 has unlimited stock. A sold-out
  // flower has both quantity 0 and inStock false (see nextFlowerStockUpdate).
  const tracked = typeof current === 'number' && Number.isFinite(current)
    && (!flower || current > 0 || data?.inStock === false);
  if (!cancelling && (!data || data.inStock === false || (tracked && current < debit.quantity))) {
    throw new OrderStockError('Нельзя восстановить заказ. Проверьте наличие товаров и компонентов букета.');
  }
  // Do not recreate deleted catalog entries or turn unlimited stock into a limit.
  if (!tracked) return null;
  const stockQuantity = current + (cancelling ? debit.quantity : -debit.quantity);
  if (flower && (current === 0 || stockQuantity === 0)) {
    return { stockQuantity, inStock: stockQuantity > 0 };
  }
  return { stockQuantity };
}
