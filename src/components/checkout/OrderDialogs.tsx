import { useNavigate } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel
} from "@/components/ui/alert-dialog";
import type { OrderSubmission } from '@/hooks/useOrderSubmission';

export function OrderDialogs({ submission, onRestart, pickup }: { pickup: boolean; submission: OrderSubmission; onRestart: () => void }) {
  const navigate = useNavigate();
  const { orderConflict, priceChange, isSubmitting, handleSubmitOrder, dismissConflict, dismissPriceChange } = submission;
  return (
    <>
      <AlertDialog open={!!orderConflict} onOpenChange={open => { if (!open) dismissConflict(); }}>
        <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Objednávka už existuje</AlertDialogTitle>
            <AlertDialogDescription>{orderConflict}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Zpět</AlertDialogCancel>
            <Button variant="outline" onClick={onRestart}>Začít novou objednávku</Button>
            <Button onClick={() => navigate('/contact')}>Kontakt</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={!!priceChange}
        onOpenChange={open => { if (!open && !isSubmitting) dismissPriceChange(); }}>
        {priceChange && (
          <AlertDialogContent className="w-[calc(100%-2rem)] max-h-[85vh] overflow-y-auto rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Cena objednávky se změnila</AlertDialogTitle>
              <AlertDialogDescription>
                Původní částka byla {priceChange.previousTotal} Kč.
                Zkontrolujte prosím aktuální ceny{pickup ? '' : ' včetně dopravy'}.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-2 text-sm">
              {priceChange.quote.items.map((item, index) => (
                <div key={index} className="flex justify-between gap-3">
                  <span>{item.name}</span>
                  <span className="whitespace-nowrap">{item.quantity} × {item.price} Kč</span>
                </div>
              ))}
              <div className="flex justify-between"><span>{pickup ? 'Osobní odběr' : 'Doprava'}</span><span>{priceChange.quote.deliveryFee} Kč</span></div>
              <div className="flex justify-between border-t pt-3 font-semibold text-base">
                <span>Celkem k úhradě</span><span>{priceChange.quote.totalPrice} Kč</span>
              </div>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSubmitting}>Zpět</AlertDialogCancel>
              <Button disabled={isSubmitting} onClick={() => handleSubmitOrder(priceChange.quote.totalPrice)}>
                {isSubmitting ? 'Zpracování…' : `Objednat za ${priceChange.quote.totalPrice} Kč`}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </>
  );
}
