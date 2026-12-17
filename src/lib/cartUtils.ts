import type { CartItem } from '../context/CartContext';

export const MAX_ITEM_QUANTITY = 99;

export function productLimit(product: { stockQuantity?: number; inStock?: boolean }): number {
  if (product.inStock === false) return 0;
  const stock = product.stockQuantity;
  if (typeof stock !== 'number') return MAX_ITEM_QUANTITY;
  return Number.isFinite(stock) ? Math.min(MAX_ITEM_QUANTITY, Math.max(0, Math.floor(stock))) : 0;
}

export function remainingQuantity(limit: number, alreadyInCart: number): number {
  return Math.max(0, limit - alreadyInCart);
}

// Reject the whole addition if an intervening click has consumed the remainder.
export function addCartItems(current: CartItem[], item: Omit<CartItem, 'quantity'>, quantity: number) {
  const existing = current.find(line => line.id === item.id);
  const total = (existing?.quantity ?? 0) + quantity;
  if (!Number.isInteger(quantity) || quantity <= 0 || total > productLimit(item)) return current;
  const line = { ...item, quantity: total };
  return existing ? current.map(entry => entry === existing ? line : entry) : [...current, line];
}

export function changeQuantity(item: CartItem, quantity: number): CartItem {
  const next = clampQuantity(quantity);
  if (next > item.quantity && next > productLimit(item)) return item;
  return { ...item, quantity: next };
}

export function clampQuantity(quantity: number): number {
  if (Number.isNaN(quantity)) return 1;
  return Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.trunc(quantity)));
}

// Accept either parsed data or the raw localStorage value. Preserve product metadata.
export function sanitizeGuestCart(value: unknown): CartItem[] {
  try {
    const parsed: unknown = typeof value === 'string' ? JSON.parse(value) : value;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry: unknown) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
      const item = entry as Record<string, unknown>;
      if (typeof item.id !== 'string' || typeof item.price !== 'number' ||
          !Number.isFinite(item.price) || item.price <= 0 ||
          typeof item.quantity !== 'number' || !Number.isInteger(item.quantity)) return [];
      return [{
        ...item,
        id: item.id,
        price: item.price,
        quantity: clampQuantity(item.quantity),
        name: typeof item.name === 'string' ? item.name : '',
        imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : '',
      }];
    });
  } catch {
    return [];
  }
}
