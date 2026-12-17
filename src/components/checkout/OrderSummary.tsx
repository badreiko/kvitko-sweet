import { ShoppingBag } from 'lucide-react';
import { motion } from 'framer-motion';
import { Separator } from "@/components/ui/separator";
import type { CartItem } from '@/context/CartContext';
import { lineTotal, type orderTotals } from '@/lib/pricing.mjs';

interface OrderSummaryProps {
  cart: CartItem[];
  totals: ReturnType<typeof orderTotals>;
  deliverySelected: boolean;
  pickup?: boolean;
}

export function OrderSummary({ cart, totals, deliverySelected, pickup }: OrderSummaryProps) {
  const { subtotal, deliveryFee, totalPrice } = totals;
  return (
    <div className="lg:col-span-4">
      <div className="sticky top-24 bg-background/60 backdrop-blur-xl rounded-3xl border border-border/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(255,255,255,0.02)] overflow-hidden flex flex-col max-h-[calc(100vh-120px)]">
        <div className="p-6 border-b border-border/50 bg-muted/10 shrink-0">
          <h3 className="font-serif font-bold text-xl flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-primary" /> Souhrn objednávky
          </h3>
        </div>

        <div className="p-6 overflow-y-auto flex-1 scrollbar-thin space-y-4">
          {cart.map(item => (
            <div key={item.id} className="flex gap-4 items-center group">
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-muted relative shrink-0">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full shadow-sm">
                  {item.quantity}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{item.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{item.quantity} × {item.price} Kč</p>
              </div>
              <p className="font-semibold text-sm whitespace-nowrap">{lineTotal(item)} Kč</p>
            </div>
          ))}

          <Separator className="my-6 bg-border/50" />

          <div className="space-y-3 text-sm">
            <div className="flex justify-between items-center text-muted-foreground">
              <span>Mezisoučet</span>
              <span className="font-medium">{subtotal} Kč</span>
            </div>
            <div className="flex justify-between items-center text-muted-foreground">
              <span>{pickup ? 'Osobní odběr' : 'Doprava'}</span>
              <span>
                {!deliverySelected ? (
                  <span className="text-xs">dle výběru v kroku 2</span>
                ) : deliveryFee === 0 ? (
                  <span className="text-primary font-medium bg-primary/10 px-2 py-0.5 rounded-md text-xs uppercase tracking-wider">Zdarma</span>
                ) : (
                  <span className="font-medium">{deliveryFee} Kč</span>
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="p-6 bg-muted/20 border-t border-border/50 shrink-0">
          <div className="flex justify-between items-end">
            <span className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Celkem k úhradě</span>
            <motion.span
              key={totalPrice}
              initial={{ scale: 1.05, opacity: 0.8 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-2xl font-serif font-bold text-foreground"
            >
              {totalPrice} Kč
            </motion.span>
          </div>
        </div>
      </div>
    </div>
  );
}
