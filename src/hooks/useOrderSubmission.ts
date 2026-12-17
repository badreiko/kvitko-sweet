import { useState, useRef } from 'react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { buildOrderRequest, type CheckoutForm } from '@/lib/checkout';
import { createOrder, CreateOrderError, generateIdempotencyKey, OrderQuote } from '@/firebase/services/orderService';
import { auth } from '@/firebase/config';
import { checkoutAttempt, finishCheckoutAttempt } from '@/lib/checkoutAttempt';
import { toast } from 'sonner';

export function useOrderSubmission(form: CheckoutForm, totalPrice: number, canSubmit: boolean) {
  const { user } = useAuth();
  const { cart, clearCart } = useCart();
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Синхронная защита от двойной отправки: state обновляется асинхронно,
  // и быстрый двойной клик успел бы отправить два заказа.
  const submittingRef = useRef(false);
  const attemptScope = user ? 'uid:' + user.id : 'guest';
  const [orderConflict, setOrderConflict] = useState('');
  const [orderNumber, setOrderNumber] = useState<string>('');
  const [orderTotal, setOrderTotal] = useState(0);
  const [priceChange, setPriceChange] = useState<{
    quote: OrderQuote;
    previousTotal: number;
    cart: typeof cart;
  } | null>(null);

  function startNewOrder() {
    finishCheckoutAttempt(attemptScope);
    setOrderConflict('');
  }

  async function handleSubmitOrder(expectedTotal = totalPrice) {
    if (submittingRef.current || !canSubmit || !cart.length || orderNumber) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const key = checkoutAttempt(attemptScope, generateIdempotencyKey);
      const request = buildOrderRequest(form, cart, expectedTotal, key);
      const idToken = user && auth.currentUser ? await auth.currentUser.getIdToken() : null;
      const result = await createOrder(request, idToken);
      finishCheckoutAttempt(attemptScope);
      setPriceChange(null);
      setOrderNumber(result.orderNumber);
      setOrderTotal(result.totalPrice);
      await clearCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      toast.success('Objednávka byla úspěšně vytvořena!');
    } catch (error) {
      if (error instanceof CreateOrderError && error.quote) {
        setPriceChange({ quote: error.quote, previousTotal: expectedTotal, cart });
        return;
      }
      if (error instanceof CreateOrderError && error.status === 409 && error.field === 'idempotencyKey') {
        setPriceChange(null);
        setOrderConflict(error.message);
        return;
      }
      if (!(error instanceof CreateOrderError && (error.status === 0 || error.status >= 500))) {
        setPriceChange(null);
      }
      console.error('Error creating order:', error);
      if (error instanceof CreateOrderError) {
        toast.error(error.message);
      } else {
        toast.error('Chyba při vytváření objednávky. Zkuste to prosím znovu.');
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return {
    orderNumber, orderTotal, isSubmitting, handleSubmitOrder, orderConflict, startNewOrder,
    priceChange: priceChange?.cart === cart ? priceChange : null,
    dismissConflict: () => setOrderConflict(''),
    dismissPriceChange: () => setPriceChange(null),
  };
}

export type OrderSubmission = ReturnType<typeof useOrderSubmission>;
