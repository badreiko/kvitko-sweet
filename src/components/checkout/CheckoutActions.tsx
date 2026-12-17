import { ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from "@/components/ui/button";

interface CheckoutActionsProps {
  step: number;
  setStep: (step: number) => void;
  canContinue: boolean;
  canSubmit: boolean;
  isSubmitting: boolean;
  handleSubmitOrder: () => void;
}

export function CheckoutActions({
  step, setStep, canContinue, canSubmit, isSubmitting, handleSubmitOrder,
}: CheckoutActionsProps) {
  const navigate = useNavigate();
  return (
    <div className="mt-auto pt-8 flex items-center justify-between border-t border-border/50">
      <Button
        variant="ghost"
        disabled={isSubmitting}
        className="text-muted-foreground hover:text-foreground hover:bg-muted"
        onClick={() => step > 1 ? setStep(step - 1) : navigate('/cart')}
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        {step === 1 ? 'Zpět do košíku' : 'Zpět'}
      </Button>

      {step < 3 ? (
        <Button
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            setStep(step + 1);
          }}
          disabled={!canContinue}
          className="rounded-full px-8 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all"
        >
          Pokračovat
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      ) : (
        <Button
          onClick={() => handleSubmitOrder()}
          disabled={!canSubmit || isSubmitting}
          className="rounded-full px-8 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all min-w-[200px]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Zpracování...
            </>
          ) : (
            <>
              Potvrdit objednávku
              <Check className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      )}
    </div>
  );
}
