import { Banknote, CreditCard, Landmark } from 'lucide-react';
import { Checkbox } from "@/components/ui/checkbox";
import type { CheckoutFields } from '@/hooks/useCheckoutForm';
import type { PaymentMethod } from '@/firebase/services/deliverySettingsService';

const paymentIcons: Record<string, React.ElementType> = {
  'credit-card': CreditCard,
  'banknote': Banknote,
  'landmark': Landmark,
  // Fallbacks for older DB entries
  'map-pin': Banknote,
  'package-check': Landmark,
};

type PaymentProps = Omit<CheckoutFields, 'handleInputChange'> & { paymentMethods: PaymentMethod[] };

export function PaymentStep({ form, updateForm, paymentMethods }: PaymentProps) {
  const { selectedPayment, termsAccepted } = form;
  return (
    <div className="flex-1">
      <div className="mb-8">
        <h2 className="text-2xl font-serif font-bold flex items-center gap-2">
          <CreditCard className="h-6 w-6 text-primary" /> Zvolte způsob platby
        </h2>
        <p className="text-muted-foreground mt-2">Bezpečná a rychlá platba pro dokončení nákupu.</p>
      </div>

      {paymentMethods.length === 0 ? (
        <div className="p-6 rounded-2xl bg-muted/20 border border-dashed text-center">
          <p className="text-muted-foreground">
            Žádné způsoby platby nejsou k dispozici.
          </p>
        </div>
      ) : (
        <div role="radiogroup" aria-label="Způsob platby" className="grid grid-cols-1 gap-4">
          {paymentMethods.map(method => {
            const isSelected = selectedPayment === method.id;
            return (
              <label
                key={method.id}
                className={`cursor-pointer focus-within:ring-2 focus-within:ring-primary relative overflow-hidden flex items-center p-5 rounded-2xl border transition-all duration-300 ${isSelected
                  ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20'
                  : 'border-border/50 bg-background hover:border-primary/50 hover:shadow-sm'
                  }`}>
                <input type="radio" className="sr-only" name="paymentMethods" value={method.id} checked={selectedPayment === method.id} onChange={() => updateForm({ selectedPayment: method.id })} />
                <div className={`h-5 w-5 rounded-full border flex-shrink-0 flex items-center justify-center mr-5 transition-colors ${isSelected ? 'border-primary bg-primary' : 'border-muted-foreground bg-transparent'}`}>
                  {isSelected && <div className="h-2 w-2 rounded-full bg-white" />}
                </div>
                <div className="mr-5 opacity-80 flex items-center justify-center text-primary">
                  {(() => {
                    const Icon = paymentIcons[method.icon] || CreditCard;
                    return <Icon className="h-8 w-8" />;
                  })()}
                </div>
                <div className="flex-1">
                  <p className={`font-semibold text-lg ${isSelected ? 'text-primary' : 'text-foreground'}`}>{method.name}</p>
                  <p className="text-sm text-muted-foreground">{method.description}</p>
                </div>
              </label>
            );
          })}
        </div>
      )}

      <div className="mt-8 bg-muted/30 border border-border/50 rounded-2xl p-5">
        <div className="flex items-start space-x-3">
          <Checkbox
            id="terms"
            checked={termsAccepted}
            onCheckedChange={(checked) => updateForm({ termsAccepted: checked === true })}
            className="mt-1"
          />
          <div className="grid gap-1.5 leading-none">
            <label
              htmlFor="terms"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer text-foreground"
            >
              Souhlasím s obchodními podmínkami a zpracováním osobních údajů
            </label>
            <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
              Potvrzuji, že jsem se seznámil/a s <button onClick={(e) => { e.preventDefault(); window.open('/terms', '_blank') }} className="text-primary hover:underline">Obchodními podmínkami</button> a <button onClick={(e) => { e.preventDefault(); window.open('/privacy', '_blank') }} className="text-primary hover:underline">Zásadami zpracování osobních údajů</button> a souhlasím s nimi. Souhlas je povinný pro dokončení objednávky.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
