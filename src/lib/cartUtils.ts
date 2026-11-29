import type { CartItem } from '../context/CartContext';

export const MAX_ITEM_QUANTITY = 99;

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
