import { BouquetFlowerCard } from "@/components/BouquetFlowerCard";
import { findPaletteColor } from "@/lib/flowerPalette";
import { Badge } from "@/components/ui/badge";
import customBouquetFallback from "@/assets/custom-bouquet.svg";
import type { BouquetBuilder } from '@/hooks/useBouquetBuilder';
import { QuantityControl } from './QuantityControl';

const colorLabel = (color?: string) => findPaletteColor(color)?.name ?? color?.trim();

export function FlowerStep({ loading, options, lines, onChange }: BouquetBuilder['flowerStep']) {
  const totalItemsCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <div className="flex-1">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-serif font-bold">Vyberte květiny</h2>
          <p className="text-muted-foreground mt-2">Základ vaší kytice. Můžete kombinovat různé druhy a barvy.</p>
        </div>
        <Badge variant="outline" className="text-lg py-1 px-3 bg-primary/5 hidden sm:flex">
          {totalItemsCount} ks
        </Badge>
      </div>

      {/* gap-y и pt — место для цветка, который при наведении выходит над карточкой */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10 pt-6 pb-8">
        {loading ? (
          <div className="col-span-full flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
            <span className="text-muted-foreground animate-pulse">Načítání čerstvých květin...</span>
          </div>
        ) : options.length === 0 ? (
          <div className="col-span-full text-center py-12 bg-muted/20 rounded-2xl border border-dashed border-border">
            <p className="text-muted-foreground">V současné době nejsou k dispozici žádné květiny.</p>
          </div>
        ) : (
          options.map(flower => {
            const qty = lines.find(line => line.id === flower.id)?.quantity ?? 0;
            return (
              <BouquetFlowerCard
                key={flower.id}
                imageUrl={flower.imageUrl || customBouquetFallback}
                name={flower.name}
                label={colorLabel(flower.color)}
                description={flower.description?.trim()}
                price={flower.price}
                focalPoint={flower.imageFocalPoint}
                zoom={flower.imageZoom}
                selected={qty > 0}
              >
                <QuantityControl option={flower} quantity={qty} onChange={onChange} />
              </BouquetFlowerCard>
            );
          })
        )}
      </div>
    </div>
  );
}
