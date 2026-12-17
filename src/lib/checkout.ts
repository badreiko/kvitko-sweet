import type { CartItem } from '@/context/CartContext';
import type { DeliveryZone, PaymentMethod } from '@/firebase/services/deliverySettingsService';
import type { Store } from '@/firebase/services/storeService';
import type { CreateOrderRequest, CreateOrderRequestItem } from '@/firebase/services/orderService';

export interface CustomerInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  postalCode: string;
  note: string;
}

export interface CheckoutForm {
  customerInfo: CustomerInfo;
  companyFax: string;
  deliveryType: 'delivery' | 'pickup';
  selectedZone: string;
  selectedStore: string;
  selectedPayment: string;
  termsAccepted: boolean;
}

export interface CheckoutOptions {
  deliveryZones: DeliveryZone[];
  paymentMethods: PaymentMethod[];
  stores: Store[];
}

export function resolveCheckoutSelection(form: CheckoutForm, { stores, deliveryZones }: CheckoutOptions): CheckoutForm {
  const pickup = !deliveryZones.length || (form.deliveryType === 'pickup' && stores.length > 0);
  return {
    ...form,
    deliveryType: pickup ? 'pickup' : 'delivery',
    selectedStore: pickup ? (stores.length === 1 ? stores[0].id : form.selectedStore) : '',
    selectedZone: pickup ? '' : form.selectedZone,
  };
}

export function canReachCheckoutStep(step: number, form: CheckoutForm, options: CheckoutOptions) {
  const { customerInfo: customer, deliveryType, selectedStore, selectedZone, selectedPayment } = form;
  if (step <= 1) return true;
  if (![customer.firstName, customer.lastName, customer.email, customer.phone].every(value => value.trim())) return false;
  if (step === 2) return true;

  const deliveryValid = deliveryType === 'pickup'
    ? options.stores.some(store => store.id === selectedStore)
    : options.deliveryZones.some(zone => zone.id === selectedZone)
      && [customer.street, customer.city, customer.postalCode].every(value => value.trim());
  return deliveryValid && (step === 3 || options.paymentMethods.some(method => method.id === selectedPayment));
}

function orderItem(item: CartItem): CreateOrderRequestItem {
  if (item.isCustomBouquet && item.customBouquetData) {
    const data = item.customBouquetData;
    const lines = (list?: { id: string; quantity: number }[]) => Array.isArray(list)
      ? list.map(({ id, quantity }) => ({ id, quantity }))
      : [];
    return {
      kind: 'customBouquet',
      cartItemId: item.id,
      quantity: item.quantity,
      imageUrl: item.imageUrl,
      bouquet: {
        flowers: lines(data.flowers),
        wrappingId: data.wrapping?.id || undefined,
        additionalItems: lines(data.additionalItems),
        message: data.message || ''
      }
    };
  }
  return { kind: 'product', productId: item.id, quantity: item.quantity };
}

// Send only IDs and quantities for pricing, including customized bouquets.
export function buildOrderRequest(
  form: CheckoutForm, cart: CartItem[], expectedTotal: number, idempotencyKey: string,
): CreateOrderRequest {
  const { firstName, lastName, email, phone, note, street, city, postalCode } = form.customerInfo;
  return {
    items: cart.map(orderItem),
    customer: { firstName, lastName, email, phone, note },
    delivery: form.deliveryType === 'delivery'
      ? { type: 'delivery', zoneId: form.selectedZone, address: { street, city, postalCode } }
      : { type: 'pickup', storeId: form.selectedStore },
    paymentMethodId: form.selectedPayment,
    expectedTotal,
    idempotencyKey,
    company_fax: form.companyFax,
  };
}
