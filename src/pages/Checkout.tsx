import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShopIcon } from '@/components/ShopIcon';
import { Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import Layout from '@/components/layout/Layout';
import { StepNavigation } from '@/components/StepNavigation';
import { CustomerStep } from '@/components/checkout/CustomerStep';
import { DeliveryStep } from '@/components/checkout/DeliveryStep';
import { PaymentStep } from '@/components/checkout/PaymentStep';
import { OrderConfirmation } from '@/components/checkout/OrderConfirmation';
import { CheckoutActions } from '@/components/checkout/CheckoutActions';
import { OrderSummary } from '@/components/checkout/OrderSummary';
import { OrderDialogs } from '@/components/checkout/OrderDialogs';
import { useCart } from '@/context/CartContext';
import { useCheckoutForm } from '@/hooks/useCheckoutForm';
import { useCheckoutOptions } from '@/hooks/useCheckoutOptions';
import { useOrderSubmission } from '@/hooks/useOrderSubmission';
import { orderTotals } from '@/lib/pricing.mjs';

const checkoutSteps = (delivery: boolean) => [
  { label: 'Údaje', icon: <ShopIcon name="profile" className="size-5" /> },
  { label: delivery ? 'Doprava' : 'Odběr', icon: <ShopIcon name={delivery ? 'delivery' : 'pickup'} className="size-5" /> },
  { label: 'Platba', icon: <ShopIcon name="card" className="size-5" /> },
];

export default function Checkout() {
  const navigate = useNavigate();
  const { cart, loading: cartLoading } = useCart();
  const { options, isLoading } = useCheckoutOptions();
  const { form, updateForm, handleInputChange, step, setStep, canReachStep, canSubmit } = useCheckoutForm(options);
  const steps = checkoutSteps(options.deliveryZones.length > 0);
  const pickup = form.deliveryType === 'pickup';
  const fields = { form, updateForm, handleInputChange };
  const zone = options.deliveryZones.find(item => item.id === form.selectedZone);
  const totals = orderTotals(cart, form.deliveryType, zone);
  const submission = useOrderSubmission(form, totals.totalPrice, canSubmit);
  const { orderNumber, orderTotal, isSubmitting, handleSubmitOrder } = submission;

  useEffect(() => {
    if (!cartLoading && cart.length === 0 && !orderNumber) navigate('/cart');
  }, [cart.length, cartLoading, orderNumber, navigate]);

  function restart() {
    submission.startNewOrder();
    updateForm({ termsAccepted: false });
    setStep(1);
  }

  if (isLoading) {
    return (
      <Layout>
        <div className="container-custom py-24 flex flex-col items-center justify-center min-h-[60vh] text-center">
          <Loader2 className="h-10 w-10 animate-spin text-primary mb-6" />
          <p className="text-xl text-muted-foreground animate-pulse">Připravujeme pokladnu...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <OrderDialogs pickup={pickup} submission={submission} onRestart={restart} />
      <section className="bg-primary/5 pt-12 pb-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="container-custom relative z-10">
          <h1 className="text-3xl md:text-5xl font-serif font-bold mb-4 text-foreground tracking-tight balance-text">
            Bezpečné <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent italic font-light pr-2">Odbavení</span>
          </h1>
        </div>
      </section>

      <section className="py-8 bg-background min-h-[600px]">
        <div className="container-custom">
          {!orderNumber && (
            <div className="mb-10 max-w-4xl mx-auto">
              <StepNavigation steps={steps} step={step} onSelect={setStep}
                canReachStep={number => !isSubmitting && canReachStep(number)} />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            {/* Main Content Area */}
            <div className="lg:col-span-8 overflow-hidden min-h-[400px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={orderNumber || step}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3, ease: "easeInOut" }}
                  className="h-full flex flex-col"
                >
                  {orderNumber ? (
                    <OrderConfirmation orderNumber={orderNumber} orderTotal={orderTotal} email={form.customerInfo.email} />
                  ) : (
                    <>
                      {step === 1 && <CustomerStep {...fields} pickup={pickup} />}
                      {step === 2 && (
                        <DeliveryStep {...fields} stores={options.stores}
                          deliveryZones={options.deliveryZones} subtotal={totals.subtotal} />
                      )}
                      {step === 3 && (
                        <PaymentStep form={form} updateForm={updateForm} paymentMethods={options.paymentMethods} />
                      )}
                      <CheckoutActions step={step} setStep={setStep} canContinue={canReachStep(step + 1)}
                        canSubmit={canSubmit} isSubmitting={isSubmitting} handleSubmitOrder={handleSubmitOrder} />
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
            {!orderNumber && (
              <OrderSummary pickup={pickup} cart={cart} totals={totals} deliverySelected={form.deliveryType === 'pickup' || !!zone} />
            )}
          </div>
        </div>
      </section>
    </Layout>
  );
}
