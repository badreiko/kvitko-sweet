import { Link } from 'react-router-dom';
import { ShopIcon } from '@/components/ShopIcon';
import { Navigation } from 'lucide-react';
import { useFulfillment } from '@/context/FulfillmentContext';
import { Button } from '@/components/ui/button';
import { ShopHours } from './ShopHours';

export function WoltButton() {
  const { wolt } = useFulfillment();
  return wolt ? <Button variant="outline" className="rounded-full" asChild>
    <a href={wolt} target="_blank" rel="noopener noreferrer">Objednat přes Wolt ↗</a>
  </Button> : null;
}

export function ShopInfo() {
  const { address, stores } = useFulfillment();
  return (
    <div>
      <p className="season-eyebrow mb-3">Praha 4 · Nusle</p>
      <h2 className="text-3xl md:text-4xl font-serif font-bold tracking-tight mb-4">
        Navštivte naši <span className="text-season-accent italic">prodejnu</span>
      </h2>
      <p className="text-muted-foreground">Přijďte si vybrat čerstvé květiny přímo k nám.
        {stores.length > 0 && ' Kytici si můžete objednat i online a vyzvednout osobně.'}
      </p>
      <div className="my-5 rounded-2xl border border-season-line bg-background/70 p-4">
        <p className="flex gap-2 font-medium"><ShopIcon name="address" className="size-5" />{address}</p>
        <ShopHours />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {address && <Button asChild className="rounded-full px-6 h-12">
          <a target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(address)}>
            <Navigation className="mr-2 size-4" /> Naplánovat trasu
          </a>
        </Button>}
        <Link className="text-season-accent hover:underline" to="/contact">Kontaktujte nás</Link>
        <WoltButton />
      </div>
    </div>
  );
}
