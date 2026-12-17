import { openingRows } from '@/lib/fulfillment';
import type { Store } from '@/firebase/services/storeService';
import { useFulfillment } from '@/context/FulfillmentContext';

export function ShopHours({ store }: { store?: Store }) {
  const { rows, hours } = useFulfillment();
  const schedule = store ? openingRows(store.openingHours, hours) : rows;
  return (
    <dl aria-label="Otevírací doba" className="mt-3 divide-y divide-border/60 text-sm">
      {schedule.map(({ short, hours: value }) => (
        <div key={short} className="flex flex-wrap justify-between gap-2 py-2">
          <dt className="text-muted-foreground">{short}</dt><dd className="font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
