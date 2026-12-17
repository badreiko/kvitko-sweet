import type { OpeningHours } from '@/firebase/services/settingsService';
import { createContext, useContext, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getActiveDeliveryZones, type DeliveryZone } from '@/firebase/services/deliverySettingsService';
import { getActiveStores, type Store } from '@/firebase/services/storeService';
import { useSiteTheme } from './SiteThemeContext';
import { openingRows, storeAddress, woltLink } from '@/lib/fulfillment';

const noZones: DeliveryZone[] = [];
const noStores: Store[] = [];
const FulfillmentContext = createContext({
  delivery: false, zones: noZones, stores: noStores, loading: true, error: false,
  rows: openingRows(), hours: undefined as OpeningHours | undefined, address: '', wolt: '', label: 'Osobní odběr',
});

export function FulfillmentProvider({ children }: { children: ReactNode }) {
  const { settings } = useSiteTheme();
  const enabled = settings?.deliveryEnabled === true;
  const zonesQuery = useQuery({
    queryKey: ['fulfillment', 'zones'], queryFn: () => getActiveDeliveryZones(),
    enabled, staleTime: 60_000, retry: 1,
  });
  const storesQuery = useQuery({
    queryKey: ['fulfillment', 'stores'], queryFn: getActiveStores, staleTime: 60_000, retry: 1,
  });
  const zones = enabled ? zonesQuery.data ?? noZones : noZones;
  const stores = storesQuery.data ?? noStores;
  const store = stores.length === 1 ? stores[0] : undefined;
  const rows = storesQuery.isLoading ? [] : openingRows(store?.openingHours, settings?.openingHours);
  const delivery = zones.length > 0;
  const loading = !settings || (enabled && zonesQuery.isLoading) || storesQuery.isLoading;
  const label = delivery ? 'Doručení' : stores.length ? 'Osobní odběr' : 'Prodejna';
  return (
    <FulfillmentContext.Provider value={{
      delivery, zones, stores, label, loading, rows, address: store ? storeAddress(store) : settings?.address?.trim() ?? '',
      hours: settings?.openingHours, wolt: woltLink(settings?.woltUrl), error: storesQuery.isError || (enabled && zonesQuery.isError),
    }}>
      {children}
    </FulfillmentContext.Provider>
  );
}

export function useFulfillment() {
  return useContext(FulfillmentContext);
}
