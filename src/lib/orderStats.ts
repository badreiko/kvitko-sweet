import type { Order, OrderStats } from '../firebase/services/orderService';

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
