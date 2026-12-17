import { Store } from 'lucide-react';
import { useFulfillment } from '@/context/FulfillmentContext';
import type { HomePageSettings } from '@/lib/homePage';
import homeFreshFlowersIcon from '@/assets/icons/home/home-fresh-flowers.webp';
import homeHandmadeIcon from '@/assets/icons/home/home-handmade.webp';
import homeFastDeliveryIcon from '@/assets/icons/home/home-fast-delivery.webp';

const icons = [homeFreshFlowersIcon, homeHandmadeIcon, homeFastDeliveryIcon];

export function HomeBenefits({ items, delivery, compact }: {
  items: HomePageSettings['benefits'];
  delivery: string;
  compact: boolean;
}) {
  const { delivery: hasDelivery } = useFulfillment();
  return (
    <section className={`shop-benefits border-y season-band season-divider ${compact ? 'py-4' : 'py-6 md:py-10'}`}>
      <div className="container-custom">
        <div className={compact ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-10'}>
          {items.map((item, index) => (
            <div key={icons[index]} className={compact ? 'flex flex-col sm:flex-row gap-2 items-center text-center justify-center' : 'flex items-center gap-4'}>
              <div className={`benefit-icon bg-season-soft rounded-2xl shrink-0 ${compact ? 'p-1' : 'p-3'}`}>
                {index === 2 && !hasDelivery ? <Store className="size-8 text-season-accent" /> : <img src={icons[index]} alt="" className="h-8 w-8 object-contain" />}
              </div>
              <div className="min-w-0 break-words">
                <h3 className={`font-serif font-bold leading-tight ${compact ? 'text-sm md:text-lg' : 'text-lg'}`}>{index === 2 && !hasDelivery ? delivery : item.title || (index === 2 ? delivery : '')}</h3>
                {!compact && <p className="text-muted-foreground text-sm">{index === 2 && !hasDelivery ? 'Praha 4 · Nusle' : item.text}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
