import { ShopIcon } from '@/components/ShopIcon';
import { Check } from 'lucide-react';
import { FramedImage } from "@/components/FramedImage";
import customBouquetFallback from "@/assets/custom-bouquet.svg";
import type { BouquetBuilder } from '@/hooks/useBouquetBuilder';

export function WrappingStep({ loading, options, wrapping: selected, onChange }: BouquetBuilder['wrappingStep']) {
  const noWrappingSelected = !selected;

  return (
    <div className="flex-1">
      <div className="mb-8">
        <h2 className="text-3xl font-serif font-bold">Způsob balení</h2>
        <p className="text-muted-foreground mt-2">Dodejte vaší kytici ten správný finiš s našimi prémiovými materiály.</p>
      </div>

      <div role="radiogroup" aria-label="Balení kytice" className="grid grid-cols-1 sm:grid-cols-2 gap-5 pb-8">
        {loading ? (
          <div className="col-span-full flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin mb-4" />
            <span className="text-muted-foreground animate-pulse">Načítání stylů balení...</span>
          </div>
        ) : (
          <>
            <label
              className={`cursor-pointer focus-within:ring-2 focus-within:ring-primary group relative bg-background rounded-2xl border transition-all duration-300 overflow-hidden flex flex-row items-center p-3 gap-4 ${noWrappingSelected ? 'border-primary shadow-md ring-1 ring-primary/20 bg-primary/5' : 'border-border/50 hover:border-primary/50 shadow-sm hover:shadow-md'}`}
            >
              <input type="radio" className="sr-only" name="wrapping" value="" checked={noWrappingSelected} onChange={() => onChange(undefined)} />
              <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-xl overflow-hidden bg-muted/30 shrink-0 relative flex items-center justify-center">
                <ShopIcon name="bouquets" className="w-8 h-8" />
                {noWrappingSelected && (
                  <div className="absolute inset-0 bg-primary/20 flex items-center justify-center backdrop-blur-[1px]">
                    <div className="bg-primary text-primary-foreground rounded-full p-1.5 shadow-lg">
                      <Check className="w-5 h-5" />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex-1 py-2">
                <h3 className={`font-medium mb-1 ${noWrappingSelected ? 'text-primary' : 'text-foreground'}`}>Bez balení</h3>
                <p className="text-sm text-muted-foreground">0 Kč</p>
              </div>
            </label>
            {options.map(wrapping => {
              const { name } = wrapping;
              const isSelected = selected?.id === wrapping.id;

              return (
                <label
                  key={wrapping.id}
                  className={`cursor-pointer focus-within:ring-2 focus-within:ring-primary group relative bg-background rounded-2xl border transition-all duration-300 overflow-hidden flex flex-row items-center p-3 gap-4 ${isSelected ? 'border-primary shadow-md ring-1 ring-primary/20 bg-primary/5' : 'border-border/50 hover:border-primary/50 shadow-sm hover:shadow-md'}`}
                >
                  <input type="radio" className="sr-only" name="wrapping" value={wrapping.id} checked={isSelected} onChange={() => onChange(wrapping)} />
                  <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-xl overflow-hidden bg-white shrink-0 relative">
                    <FramedImage
                      src={wrapping.imageUrl || customBouquetFallback}
                      alt={name}
                      focalPoint={wrapping.imageFocalPoint}
                      zoom={wrapping.imageZoom}
                      className="absolute inset-0"
                      imgClassName="transition-transform duration-700 group-hover:scale-105"
                    />
                    {isSelected && (
                      <div className="absolute inset-0 bg-primary/20 flex items-center justify-center backdrop-blur-[1px]">
                        <div className="bg-primary text-primary-foreground rounded-full p-1.5 shadow-lg">
                          <Check className="w-5 h-5" />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 py-2">
                    <h3 className={`font-medium mb-1 ${isSelected ? 'text-primary' : 'text-foreground'}`}>{name}</h3>
                    <p className="text-sm text-muted-foreground">{wrapping.price} Kč</p>
                  </div>
                </label>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
