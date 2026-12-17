import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { useSiteTheme } from '@/context/SiteThemeContext';
import type { Product } from '@/firebase/services/productService';
import { atelierSubtotal, capStems, seasonalBouquet, type AtelierFlower } from '@/lib/bouquetAtelier';
import { BouquetArt } from './BouquetAtelier';

// Предложение конструктора остаётся отдельной ссылкой, без фиктивного товара и кнопки покупки.
export function PreviewPicks({ products, flowers }: { products: Product[]; flowers?: AtelierFlower[] }) {
  const { themeId } = useSiteTheme();
  const stems = useMemo(() => flowers && products.length < 4
    ? capStems(seasonalBouquet(flowers, themeId), flowers, 15) : [], [flowers, themeId, products.length]);
  const byId = new Map(flowers?.map(item => [item.id, item]));
  const count = products.length + Number(!!stems.length);
  const columns = count === 4 ? 'md:grid-cols-4' : count === 3 ? 'md:grid-cols-3 max-w-5xl'
    : count === 2 ? 'max-w-2xl' : 'max-w-xs';
  return (
    <div className={`mx-auto grid gap-3 md:gap-6 ${count > 1 ? 'grid-cols-2' : 'grid-cols-1'} ${columns}`}>
      {products.map(product => <ProductCard key={product.id} product={product} />)}
      {stems.length > 0 && (
        <a href="#season-atelier" className={`relative isolate flex overflow-hidden rounded-[24px] border border-season-line season-band
          ${count === 3 ? 'col-span-2 items-center md:col-span-1 md:flex-col md:items-stretch' : 'flex-col'}`}>
          <div className={`relative mx-auto aspect-[4/5] shrink-0 ${count === 3 ? 'w-28 md:w-full' : 'w-full'}`}>
            <BouquetArt stems={stems} byId={byId} />
          </div>
          <div className="flex flex-1 flex-col p-3.5 md:p-5">
            <h3 className="font-serif font-bold text-base md:text-xl leading-snug mb-1">Sezónní návrh</h3>
            <p className="text-muted-foreground text-xs md:text-sm mb-3">Upravit složení · bez balení</p>
            <span className="mt-auto flex items-center justify-between border-t border-season-line pt-2 font-semibold md:text-lg">
              {atelierSubtotal(stems, byId)} Kč <ArrowRight className="size-4" />
            </span>
          </div>
        </a>
      )}
    </div>
  );
}
