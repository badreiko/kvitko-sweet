import { ShopIcon } from '@/components/ShopIcon';
import { ShoppingBag } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { motion, AnimatePresence } from "framer-motion";
import customBouquetFallback from "@/assets/custom-bouquet.svg";
import type { BouquetSelection, BouquetLine } from '@/lib/bouquetBuilder';
import { lineTotal } from '@/lib/pricing.mjs';

function SummaryLine({ line, flower = false }: { line: BouquetLine; flower?: boolean }) {
  return (
    <div className="flex justify-between items-center gap-2">
      <div className="flex items-center gap-3">
        <div className={`overflow-hidden bg-muted relative ${flower ? 'w-10 h-10 rounded-lg' : 'w-8 h-8 rounded-md'}`}>
          <img src={line.imageUrl || customBouquetFallback} alt={line.name} className="w-full h-full object-cover" />
          {(flower || line.quantity > 1) && (
            <div className="absolute top-0 right-0 bg-primary/90 text-white text-[10px] w-4 h-4 flex items-center justify-center font-bold rounded-bl-lg shadow-sm">
              {line.quantity}
            </div>
          )}
        </div>
        <span className="text-sm font-medium truncate max-w-[120px] xl:max-w-[160px]">{line.name}</span>
      </div>
      <motion.span key={line.quantity} initial={{ y: -5, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-sm text-muted-foreground whitespace-nowrap">
        {lineTotal(line)} Kč
      </motion.span>
    </div>
  );
}

function SummaryLines({ lines, title, flower }: { lines: BouquetLine[]; title: string; flower?: boolean }) {
  return (
    <div>
      <h4 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-4">{title}</h4>
      <div className="space-y-4">
        <AnimatePresence mode="popLayout">
          {lines.map(line => (
            <motion.div key={line.id} layout initial={{ opacity: 0, scale: 0.8, x: -10 }}
              animate={{ opacity: 1, scale: 1, x: 0 }} exit={{ opacity: 0, scale: 0.8 }}>
              <SummaryLine line={line} flower={flower} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

interface BouquetSummaryProps {
  selection: BouquetSelection;
  totalPrice: number;
  saving: boolean;
  onAdd: () => void;
}

export function BouquetSummary({ selection, totalPrice, saving, onAdd }: BouquetSummaryProps) {
  const { flowers, wrapping, additionalItems, message } = selection;
  return (
    <div className="lg:col-span-4">
      <div className="sticky top-24 bg-background/60 backdrop-blur-xl rounded-3xl border border-border/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(255,255,255,0.02)] overflow-hidden flex flex-col max-h-[calc(100vh-120px)]">

        <div className="p-6 border-b border-border/50 bg-muted/10 shrink-0">
          <h3 className="font-serif font-bold text-xl flex items-center gap-2">
            <ShopIcon name="bag" className="size-6" /> Vaše Kytice
          </h3>
        </div>

        <div className="p-6 overflow-y-auto flex-1 scrollbar-thin space-y-6">
          {flowers.length ? (
            <SummaryLines lines={flowers} title="Květiny" flower />
          ) : (
            <div className="py-4 text-center">
              <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
                <ShopIcon name="bouquets" className="size-6" />
              </div>
              <p className="text-sm text-muted-foreground italic">Zatím jste nevybrali žádné květiny</p>
            </div>
          )}
          {(wrapping || flowers.length > 0) && (
            <>
              <Separator className="bg-border/50" />
              <div>
                <h4 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-4">Balení</h4>
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-muted flex items-center justify-center">
                      {wrapping ? (
                        <img src={wrapping.imageUrl || customBouquetFallback} alt={wrapping.name} className="w-full h-full object-cover" />
                      ) : (
                        <ShopIcon name="bouquets" className="size-5" />
                      )}
                    </div>
                    <span className="text-sm font-medium truncate max-w-[120px] xl:max-w-[160px]">{wrapping ? wrapping.name : 'Bez balení'}</span>
                  </div>
                  <span className="text-sm text-muted-foreground whitespace-nowrap">{wrapping ? wrapping.price : 0} Kč</span>
                </motion.div>
              </div>
            </>
          )}
          {additionalItems.length > 0 && (
            <>
              <Separator className="bg-border/50" />
              <SummaryLines lines={additionalItems} title="Doplňky" />
            </>
          )}
          {message && (
            <>
              <Separator className="bg-border/50" />
              <div>
                <h4 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-2">Vzkaz na kartičku</h4>
                <p className="text-sm italic text-muted-foreground p-3 bg-muted/30 rounded-lg line-clamp-3">"{message}"</p>
              </div>
            </>
          )}
        </div>

        {/* Total & Checkout Button */}
        <div className="p-6 bg-muted/20 border-t border-border/50 shrink-0">
          <div className="flex justify-between items-end mb-6">
            <span className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Celkem za kytici</span>
            <motion.span
              key={totalPrice}
              initial={{ scale: 1.1, color: "hsl(var(--primary))" }}
              animate={{ scale: 1, color: "hsl(var(--foreground))" }}
              className="text-2xl font-bold font-serif"
            >
              {totalPrice} Kč
            </motion.span>
          </div>

          <Button
            size="lg"
            className="w-full rounded-full shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all text-base py-6 bg-primary text-primary-foreground group"
            disabled={!flowers.length || saving}
            onClick={onAdd}
          >
            Přidat do košíku
            <ShoppingBag aria-hidden="true" className="size-5 ml-2 group-hover:scale-110 transition-transform" />
          </Button>
        </div>

      </div>
    </div>
  );
}
