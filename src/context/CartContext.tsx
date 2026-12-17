// src/context/CartContext.tsx
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
  useCallback
} from 'react';
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from './AuthContext';
import { itemsSubtotal } from '@/lib/pricing.mjs';
import type { BouquetData } from '@/lib/bouquetBuilder';

export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  stockQuantity?: number;
  isCustomBouquet?: boolean;
  customBouquetData?: BouquetData;
}

interface CartContextType {
  cart: CartItem[];
  loading: boolean;
  addToCart: (item: Omit<CartItem, "quantity">, quantity?: number) => Promise<boolean>;
  removeFromCart: (itemId: string) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  getTotal: () => number;
  getItemsCount: () => number;
  clearCart: () => Promise<void>;
  saveCartToDatabase: (items?: CartItem[]) => Promise<void>;
}

const CARTS_COLLECTION = 'carts';
const GUEST_CART_KEY = 'guest_cart';

const CartContext = createContext<CartContextType | undefined>(undefined);

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}

import { mergeCartItems } from './cartMerge';
import { addCartItems, changeQuantity, clampQuantity, productLimit, sanitizeGuestCart } from '../lib/cartUtils';

const mergeAndClamp = (items: CartItem[]) =>
  mergeCartItems(items).map(item => ({ ...item, quantity: clampQuantity(item.quantity) }));

async function refreshStock(item: CartItem): Promise<CartItem> {
  if (item.isCustomBouquet) return item;
  try {
    const snapshot = await getDoc(doc(db, 'products', item.id));
    return { ...item, stockQuantity: snapshot.exists() ? productLimit(snapshot.data()) : 0 };
  } catch {
    // Keep the last known limit offline. The server verifies stock on every order.
    return item;
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const { user } = useAuth();
  const userId = user?.id;

  const cartRef = useRef<CartItem[]>([]);
  const loadingRef = useRef(true);
  const pendingOpsRef = useRef<Array<(items: CartItem[]) => CartItem[]>>([]);

  const saveCartToDatabase = useCallback(async (itemsToSave?: CartItem[]) => {
    const cartData = itemsToSave ?? cartRef.current;
    try {
      if (userId) {
        const cartRef2 = doc(db, CARTS_COLLECTION, userId);
        await setDoc(cartRef2, {
          items: cartData,
          updatedAt: serverTimestamp()
        }, { merge: true });
      } else {
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cartData));
      }
    } catch (error) {
      console.error('Error saving cart:', error);
    }
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    const loadCart = async () => {
      setLoading(true);
      loadingRef.current = true;
      pendingOpsRef.current = [];
      cartRef.current = [];
      setCart([]);
      try {
        const guestCart = localStorage.getItem(GUEST_CART_KEY);
        const guestItems = sanitizeGuestCart(guestCart);
        let resolved = mergeAndClamp(guestItems);
        if (userId) {
          const cartDoc = await getDoc(doc(db, CARTS_COLLECTION, userId));
          if (cancelled) return;
          const serverItems = cartDoc.exists() ? sanitizeGuestCart(cartDoc.data().items) : [];
          resolved = mergeAndClamp([...serverItems, ...guestItems]);
        }
        resolved = await Promise.all(resolved.map(refreshStock));
        if (cancelled) return;
        for (const operation of pendingOpsRef.current) resolved = operation(resolved);
        pendingOpsRef.current = [];
        cartRef.current = resolved;
        setCart(resolved);
        loadingRef.current = false;
        if (userId) {
          await setDoc(doc(db, CARTS_COLLECTION, userId), {
            items: resolved,
            updatedAt: serverTimestamp()
          }, { merge: true });
          if (!cancelled && guestCart !== null && localStorage.getItem(GUEST_CART_KEY) === guestCart) {
            localStorage.removeItem(GUEST_CART_KEY);
          }
        } else {
          localStorage.setItem(GUEST_CART_KEY, JSON.stringify(resolved));
        }
      } catch (error) {
        if (cancelled) return;
        console.error('Error loading cart:', error);
      } finally {
        if (!cancelled) {
          setLoading(false);
          loadingRef.current = false;
        }
      }
    };

    loadCart();
    return () => { cancelled = true; };
  }, [userId]);

  const changeCart = useCallback(async (operation: (items: CartItem[]) => CartItem[]) => {
    const nextCart = operation(cartRef.current);
    if (nextCart === cartRef.current) return false;
    cartRef.current = nextCart;
    setCart(nextCart);
    if (loadingRef.current) {
      pendingOpsRef.current.push(operation);
      return true;
    }
    await saveCartToDatabase(nextCart);
    return true;
  }, [saveCartToDatabase]);

  const addToCart = useCallback(async (item: Omit<CartItem, "quantity">, quantity = 1) => {
    return changeCart(current => addCartItems(current, item, quantity));
  }, [changeCart]);

  const removeFromCart = useCallback(async (itemId: string) => {
    await changeCart(current => current.filter(item => item.id !== itemId));
  }, [changeCart]);

  const updateQuantity = useCallback(async (itemId: string, quantity: number) => {
    if (quantity <= 0) return removeFromCart(itemId);
    await changeCart(current => current.map(item =>
      item.id === itemId ? changeQuantity(item, quantity) : item
    ));
  }, [changeCart, removeFromCart]);

  const getTotal = useCallback(() => {
    return itemsSubtotal(cart);
  }, [cart]);

  const getItemsCount = useCallback(() => {
    return cart.reduce((count, item) => count + item.quantity, 0);
  }, [cart]);

  const clearCart = useCallback(async () => {
    await changeCart(() => []);
  }, [changeCart]);

  const value = {
    cart,
    loading,
    addToCart,
    removeFromCart,
    updateQuantity,
    getTotal,
    getItemsCount,
    clearCart,
    saveCartToDatabase
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}
