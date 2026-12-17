import type { Category } from '../firebase/services/categoryService';
import type { Order, OrderStats } from '../firebase/services/orderService';
import type { Product } from '../firebase/services/productService';

export const getStartOfWeekMonday = (now: Date): Date => {
  const daysSinceMonday = (now.getDay() + 6) % 7;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysSinceMonday);
};

export const computeOrderStats = (orders: readonly Order[], now = new Date()): OrderStats => {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = getStartOfWeekMonday(now);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  // Подсчет выручки (только для доставленных заказов)
  const deliveredOrders = orders.filter(order => order.status === 'delivered');
  const revenueSince = (start: Date) => deliveredOrders
    .filter(order => order.createdAt >= start)
    .reduce((sum, order) => sum + (order.totalPrice || 0), 0);

  return {
    totalOrders: orders.length,
    pendingOrders: orders.filter(order => order.status === 'pending').length,
    processingOrders: orders.filter(order => order.status === 'processing').length,
    readyOrders: orders.filter(order => order.status === 'ready').length,
    shippedOrders: orders.filter(order => order.status === 'shipped').length,
    deliveredOrders: deliveredOrders.length,
    cancelledOrders: orders.filter(order => order.status === 'cancelled').length,
    totalRevenue: deliveredOrders.reduce((sum, order) => sum + (order.totalPrice || 0), 0),
    todayRevenue: revenueSince(startOfToday),
    weekRevenue: revenueSince(startOfWeek),
    monthRevenue: revenueSince(startOfMonth)
  };
};

export interface PopularProduct {
  id: string;
  name: string;
  price: number;
  imageUrl: string;
  category: string;
  soldQuantity: number;
}

export const resolveCategoryName = (
  categoryRef: string | undefined,
  categories: readonly Pick<Category, 'id' | 'slug' | 'name'>[],
): string => {
  if (!categoryRef) return '';
  const match = categories.find(c => c.id === categoryRef || c.slug === categoryRef);
  return match ? match.name : categoryRef;
};

export const computePopularProducts = (
  orders: readonly Order[],
  products: readonly Pick<Product, 'id' | 'name' | 'price' | 'imageUrl' | 'category'>[],
  categories: readonly Pick<Category, 'id' | 'slug' | 'name'>[],
  limit = 3,
): PopularProduct[] => {
  const productById = new Map(products.map(p => [p.id, p]));
  const sales = new Map<string, { quantity: number; name: string; price: number; imageUrl: string }>();

  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    for (const item of order.items ?? []) {
      if (item.isCustomBouquet || item.customBouquetData) continue;
      if (!item.id || !(item.quantity > 0)) continue;
      const prev = sales.get(item.id);
      if (prev) {
        prev.quantity += item.quantity;
      } else {
        sales.set(item.id, {
          quantity: item.quantity,
          name: item.name,
          price: item.price,
          imageUrl: item.imageUrl ?? '',
        });
      }
    }
  }

  return Array.from(sales.entries())
    .map(([id, entry]) => {
      const product = productById.get(id);
      return {
        id,
        name: product?.name || entry.name,
        price: product?.price ?? entry.price,
        imageUrl: product?.imageUrl || entry.imageUrl,
        category: product ? resolveCategoryName(product.category, categories) : '',
        soldQuantity: entry.quantity,
      };
    })
    .sort((a, b) => b.soldQuantity - a.soldQuantity || a.name.localeCompare(b.name))
    .slice(0, limit);
};
