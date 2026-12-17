// src/firebase/services/orderService.ts
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  runTransaction,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { db } from '../config';
import { computeOrderStats } from '@/lib/orderStats';
import { stockChange, stockMovementFor, StockDebit } from '@/lib/orderStock';
import type { BouquetData } from '@/lib/bouquetBuilder';

// Определение типов для заказов
export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  isCustomBouquet?: boolean;
  customBouquetData?: BouquetData;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  items: OrderItem[];
  stockDebits?: StockDebit[];
  totalPrice: number;
  status: 'pending' | 'processing' | 'ready' | 'shipped' | 'delivered' | 'cancelled';
  paymentStatus?: 'pending' | 'paid' | 'refunded';
  shippingAddress?: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
  };
  delivery?: {
    type: 'delivery' | 'pickup';
    zoneId: string;
    zoneName: string;
    price: number;
  };
  payment?: {
    methodId: string;
    methodName: string;
  };
  customerInfo?: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    note?: string;
  };
  createdAt: Date;
  deliveryDate?: Date;
}

export interface CustomBouquet extends BouquetData {
  id: string;
  userId: string;
  totalPrice: number;
  status: 'draft' | 'submitted' | 'confirmed' | 'cancelled';
  createdAt: Date;
}

// Константы для коллекций
const ORDERS_COLLECTION = 'orders';
const CUSTOM_BOUQUETS_COLLECTION = 'customBouquets';
// Запрос на серверное создание заказа (netlify/functions/create-order.cjs).
// Цены, склад, доставка, номер заказа и статусы считает сервер — клиент
// присылает подтверждённую сумму только для сверки.
export interface CreateOrderRequestItem {
  kind: 'product' | 'customBouquet';
  productId?: string;
  cartItemId?: string;
  quantity: number;
  imageUrl?: string;
  bouquet?: {
    flowers: { id: string; quantity: number }[];
    wrappingId?: string;
    additionalItems: { id: string; quantity: number }[];
    message?: string;
  };
}

export interface CreateOrderRequest {
  expectedTotal: number;
  items: CreateOrderRequestItem[];
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    note?: string;
  };
  delivery: {
    type: 'delivery' | 'pickup';
    zoneId?: string;
    storeId?: string;
    address?: { street: string; city: string; postalCode: string };
  };
  paymentMethodId: string;
  /** Klíč idempotence (UUID) — stejný při opakování jednoho pokusu o odeslání. */
  idempotencyKey?: string;
  /** Honeypot — vždy prázdný u skutečných kupujících. */
  company_fax?: string;
}

/** Generuje UUID v4 pro idempotenci objednávky (s bezpečným fallbackem na crypto.getRandomValues). */
export const generateIdempotencyKey = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

export interface CreateOrderResult {
  orderId: string;
  orderNumber: string;
  totalPrice: number;
}

export interface OrderQuote {
  items: Pick<OrderItem, 'name' | 'quantity' | 'price'>[];
  deliveryFee: number;
  totalPrice: number;
}

function isQuote(value: unknown): value is OrderQuote {
  const quote = value as Partial<OrderQuote> | null;
  return !!quote && Number.isFinite(quote.totalPrice) && Number.isFinite(quote.deliveryFee)
    && Array.isArray(quote.items) && quote.items.length > 0
    && quote.items.every(item => item && typeof item.name === 'string'
      && Number.isFinite(item.price) && Number.isInteger(item.quantity));
}

/** Ошибка create-order с сообщением для покупателя (по-чешски). */
export class CreateOrderError extends Error {
  status: number;
  field?: string;
  productId?: string;
  constructor(message: string, status: number, field?: string, productId?: string, readonly quote?: OrderQuote) {
    super(message);
    this.name = 'CreateOrderError';
    this.status = status;
    this.field = field;
    this.productId = productId;
  }
}

const CREATE_ORDER_ENDPOINT = '/.netlify/functions/create-order';
const CREATE_ORDER_FALLBACK_MESSAGE = 'Objednávku se nepodařilo vytvořit. Zkuste to prosím znovu.';

// Создание нового заказа через серверную функцию. idToken — Firebase ID token
// залогиненного пользователя (без него заказ создаётся как гостевой).
export const createOrder = async (
  request: CreateOrderRequest,
  idToken?: string | null
): Promise<CreateOrderResult> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;

  let response: Response;
  try {
    response = await fetch(CREATE_ORDER_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(request)
    });
  } catch {
    throw new CreateOrderError('Nepodařilo se spojit se serverem. Zkontrolujte připojení a zkuste to znovu.', 0);
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = await response.json();
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const message = typeof payload.error === 'string' && payload.error ? payload.error : CREATE_ORDER_FALLBACK_MESSAGE;
    throw new CreateOrderError(
      message,
      response.status,
      typeof payload.field === 'string' ? payload.field : undefined,
      typeof payload.productId === 'string' ? payload.productId : undefined,
      response.status === 409 && isQuote(payload.quote) ? payload.quote : undefined
    );
  }

  if (typeof payload.orderNumber !== 'string' || typeof payload.orderId !== 'string'
    || typeof payload.totalPrice !== 'number' || !Number.isFinite(payload.totalPrice)) {
    throw new CreateOrderError(CREATE_ORDER_FALLBACK_MESSAGE, response.status);
  }

  return {
    orderId: payload.orderId,
    orderNumber: payload.orderNumber,
    totalPrice: payload.totalPrice
  };
};

// Получение заказа по ID
export const getOrderById = async (orderId: string): Promise<Order | null> => {
  try {
    const docRef = doc(db, ORDERS_COLLECTION, orderId);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return {
        id: docSnap.id,
        ...docSnap.data()
      } as Order;
    } else {
      return null;
    }
  } catch (error) {
    console.error('Error getting order: ', error);
    throw error;
  }
};

// Безопасно конвертирует Firestore Timestamp в Date.
// Между addDoc и реальной записью serverTimestamp значение может быть null,
// и обычный (x as Timestamp).toDate() крашит весь маппинг.
function safeToDate(value: unknown): Date | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    try {
      return (value as Timestamp).toDate();
    } catch {
      return undefined;
    }
  }
  return undefined;
}

// Получение заказов пользователя
export const getUserOrders = async (userId: string): Promise<Order[]> => {
  try {
    const q = query(
      collection(db, ORDERS_COLLECTION),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );

    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: safeToDate(data.createdAt) || new Date(),
        deliveryDate: safeToDate(data.deliveryDate),
      };
    }) as Order[];
  } catch (error) {
    console.error('Error getting user orders: ', error);
    throw error;
  }
};

// Получение всех заказов (для админ-панели)
export const getAllOrders = async (): Promise<Order[]> => {
  try {
    const q = query(
      collection(db, ORDERS_COLLECTION),
      orderBy('createdAt', 'desc')
    );

    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: safeToDate(data.createdAt) || new Date(),
        deliveryDate: safeToDate(data.deliveryDate),
      };
    }) as Order[];
  } catch (error) {
    console.error('Error getting all orders: ', error);
    throw error;
  }
};

// Статистика заказов
export interface OrderStats {
  totalOrders: number;
  pendingOrders: number;
  processingOrders: number;
  readyOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  todayRevenue: number;
  weekRevenue: number;
  monthRevenue: number;
}

// Получение статистики заказов
export const getOrderStats = async (): Promise<OrderStats> => {
  try {
    const orders = await getAllOrders();

    return computeOrderStats(orders);
  } catch (error) {
    console.error('Error getting order stats: ', error);
    throw error;
  }
};

// Обновление статуса заказа
export const updateOrderStatus = async (
  orderId: string,
  status: Order['status'],
  paymentStatus?: Order['paymentStatus']
): Promise<void> => {
  await updateOrder(orderId, paymentStatus ? { status, paymentStatus } : { status });
};

// Интерфейс для обновления заказа
export interface OrderUpdateData {
  delivery?: Order['delivery'];
  shippingAddress?: Order['shippingAddress'];
  payment?: Order['payment'];
  paymentStatus?: Order['paymentStatus'];
  customerInfo?: Order['customerInfo'];
  totalPrice?: number;
  status?: Order['status'];
}

// Полное обновление заказа
export const updateOrder = async (
  orderId: string,
  updates: OrderUpdateData
): Promise<void> => {
  const orderRef = doc(db, ORDERS_COLLECTION, orderId);
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(orderRef);
    if (!snapshot.exists()) throw new Error('Заказ не найден');
    const order = snapshot.data() as Order;
    const patch: OrderUpdateData & { stockDebits?: StockDebit[] } = { ...updates };

    // Orders without stockDebits predate server-side stock tracking, so neither
    // cancelling nor reopening them touches stock (and stockDebits stays undefined).
    // An empty array is an explicit tracked history.
    const movement = stockMovementFor(order, updates.status);
    if (movement.kind !== 'none') {
      const cancelling = movement.kind === 'restore';
      const refs = movement.lines.map(line => doc(db, line.collection, line.id));
      const stocks = await Promise.all(refs.map(ref => tx.get(ref)));
      const debits: StockDebit[] = [];
      movement.lines.forEach((line, index) => {
        const change = stockChange(line, stocks[index].data(), cancelling);
        if (change) {
          tx.update(refs[index], change);
          debits.push(line);
        }
      });
      patch.stockDebits = debits;
    }
    tx.update(orderRef, { ...patch, updatedAt: serverTimestamp() });
  });
};

// Создание пользовательской кytice
export const createCustomBouquet = async (
  bouquetData: Omit<CustomBouquet, 'id' | 'createdAt'>
): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, CUSTOM_BOUQUETS_COLLECTION), {
      ...bouquetData,
      createdAt: serverTimestamp()
    });

    return docRef.id;
  } catch (error) {
    console.error('Error creating custom bouquet: ', error);
    throw error;
  }
};

// Получение пользовательской кytice по ID
export const getCustomBouquetById = async (bouquetId: string): Promise<CustomBouquet | null> => {
  try {
    const docRef = doc(db, CUSTOM_BOUQUETS_COLLECTION, bouquetId);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        ...data,
        createdAt: safeToDate(data.createdAt) || new Date(),
      } as CustomBouquet;
    } else {
      return null;
    }
  } catch (error) {
    console.error('Error getting custom bouquet: ', error);
    throw error;
  }
};

// Получение пользовательских букетов пользователя
export const getUserCustomBouquets = async (userId: string): Promise<CustomBouquet[]> => {
  try {
    const q = query(
      collection(db, CUSTOM_BOUQUETS_COLLECTION),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );

    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: safeToDate(data.createdAt) || new Date(),
      };
    }) as CustomBouquet[];
  } catch (error) {
    console.error('Error getting user custom bouquets: ', error);
    throw error;
  }
};

// Обновление статуса пользовательской кytice
export const updateCustomBouquetStatus = async (
  bouquetId: string,
  status: CustomBouquet['status']
): Promise<void> => {
  try {
    const bouquetRef = doc(db, CUSTOM_BOUQUETS_COLLECTION, bouquetId);
    await updateDoc(bouquetRef, { status });
  } catch (error) {
    console.error('Error updating custom bouquet status: ', error);
    throw error;
  }
};
