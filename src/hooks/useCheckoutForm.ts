import { useState, useEffect, type ChangeEvent } from 'react';
import { useAuth } from '@/context/AuthContext';
import { resolveCheckoutSelection, canReachCheckoutStep, type CheckoutForm, type CheckoutOptions } from '@/lib/checkout';

export function useCheckoutForm(options: CheckoutOptions) {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [draft, setForm] = useState<CheckoutForm>({
    customerInfo: {
      firstName: '',
      lastName: '',
      email: user?.email || '',
      phone: '',
      street: '',
      city: 'Praha',
      postalCode: '',
      note: ''
    },
    companyFax: '',
    deliveryType: options.deliveryZones.length ? 'delivery' : 'pickup',
    selectedZone: '',
    selectedStore: '',
    selectedPayment: '',
    termsAccepted: false,
  });

  useEffect(() => {
    if (!user) return;
    const [firstName, ...rest] = (user.displayName || '').split(' ');
    setForm(current => {
      const prev = current.customerInfo;
      return {
        ...current,
        customerInfo: {
          ...prev,
          firstName: prev.firstName || firstName,
          lastName: prev.lastName || rest.join(' '),
          email: user.email || prev.email,
          phone: user.phoneNumber || prev.phone,
          street: user.address?.street || prev.street,
          city: user.address?.city || prev.city,
          postalCode: user.address?.postalCode || prev.postalCode,
        },
      };
    });
  }, [user]);

  function handleInputChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, customerInfo: { ...current.customerInfo, [name]: value } }));
  }

  function updateForm(changes: Partial<CheckoutForm>) {
    setForm(current => ({ ...current, ...changes }));
  }

  const form = resolveCheckoutSelection(draft, options);
  useEffect(() => {
    if (draft.deliveryType !== form.deliveryType) {
      setForm(prev => ({ ...prev, deliveryType: form.deliveryType, selectedZone: '', termsAccepted: false }));
      setStep(prev => Math.min(prev, 2));
    }
  }, [draft.deliveryType, form.deliveryType]);

  const canReachStep = (number: number) => canReachCheckoutStep(number, form, options);
  const canSubmit = canReachStep(4) && form.termsAccepted;
  return { form, updateForm, handleInputChange, step, setStep, canReachStep, canSubmit };
}

export type CheckoutFields = Pick<ReturnType<typeof useCheckoutForm>, 'form' | 'handleInputChange' | 'updateForm'>;
