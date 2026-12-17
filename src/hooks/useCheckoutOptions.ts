import { useEffect, useState } from 'react';
import { getActivePaymentMethods } from '@/firebase/services/deliverySettingsService';
import { useFulfillment } from '@/context/FulfillmentContext';
import type { CheckoutOptions } from '@/lib/checkout';
import { toast } from 'sonner';

export function useCheckoutOptions() {
  const { stores, zones, loading } = useFulfillment();
  const [paymentMethods, setPaymentMethods] = useState<CheckoutOptions['paymentMethods']>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const payments = await getActivePaymentMethods();
        if (!cancelled) setPaymentMethods(payments);
      } catch (error) {
        if (cancelled) return;
        console.error('Error loading checkout data:', error);
        toast.error('Chyba při načítání dat');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  return { options: { stores, deliveryZones: zones, paymentMethods }, isLoading: isLoading || loading };
}
