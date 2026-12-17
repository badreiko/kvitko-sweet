import { storeAddress } from '@/lib/fulfillment';
import { ShopHours } from '@/components/ShopHours';
import { Truck, Store as StoreIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import type { CheckoutFields } from '@/hooks/useCheckoutForm';
import type { CheckoutOptions } from '@/lib/checkout';
import { computeDeliveryFee } from '@/lib/pricing.mjs';

type DeliveryProps = CheckoutFields & Pick<CheckoutOptions, 'stores' | 'deliveryZones'> & { subtotal: number };

function PickupStores({ form, updateForm, stores }: Pick<DeliveryProps, 'form' | 'updateForm' | 'stores'>) {
  const { selectedStore } = form;
  return (
    <div className="animate-fade-in-up">
      <h3 className="text-lg font-serif font-semibold mb-4">{stores.length === 1 ? 'Vaše prodejna' : 'Vyberte prodejnu'}</h3>
      {stores.length === 0 ? (
        <div className="p-6 rounded-2xl bg-muted/20 border border-dashed text-center">
          <p className="text-muted-foreground">
            Zatím nejsou k dispozici žádné prodejny pro osobní odběr.
          </p>
        </div>
      ) : (
        <div role="radiogroup" aria-label="Prodejna pro osobní odběr" className="grid grid-cols-1 gap-4">
          {stores.map(store => {
            const isSelected = selectedStore === store.id;
            return (
              <label
                key={store.id}
                className={`cursor-pointer focus-within:ring-2 focus-within:ring-primary relative overflow-hidden flex items-start p-5 rounded-2xl border transition-all duration-300 ${isSelected
                  ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20'
                  : 'border-border/50 bg-background hover:border-primary/50 hover:shadow-sm'
                  }`}>
                <input type="radio" className="sr-only" name="stores" value={store.id} checked={selectedStore === store.id} onChange={() => updateForm({ selectedStore: store.id })} />
                <div className={`mt-1 h-5 w-5 rounded-full border flex-shrink-0 flex items-center justify-center mr-4 transition-colors ${isSelected ? 'border-primary bg-primary' : 'border-muted-foreground bg-transparent'}`}>
                  {isSelected && <div className="h-2 w-2 rounded-full bg-white" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-semibold text-lg mb-1 ${isSelected ? 'text-primary' : 'text-foreground'}`}>{store.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {storeAddress(store)}
                  </p>
                  <p className="text-xs font-medium mt-2 bg-muted/50 inline-block px-2 py-1 rounded-md text-muted-foreground">
                    Tel: {store.phone}
                  </p>
                  <ShopHours store={stores.length > 1 ? store : undefined} />
                </div>
                <div className="hidden sm:block pl-4">
                  <span className="text-primary font-semibold text-sm bg-primary/10 px-3 py-1 rounded-full uppercase tracking-wider">Zdarma</span>
                </div>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DeliveryAddress({ form: { customerInfo }, handleInputChange }: Omit<CheckoutFields, 'updateForm'>) {
  return (
    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="pt-6 mt-8 border-t border-border/50 space-y-6">
      <h3 className="text-lg font-serif font-semibold">Adresa doručení</h3>
      <div className="space-y-2">
        <Label htmlFor="street" className="text-sm font-medium">Ulice a číslo popisné <span className="text-red-500">*</span></Label>
        <Input
          id="street"
          name="street"
          value={customerInfo.street}
          onChange={handleInputChange}
          placeholder="Květinová 123"
          className="bg-background border-border/50 focus-visible:ring-primary/20 rounded-xl"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="space-y-2">
          <Label htmlFor="city" className="text-sm font-medium">Město <span className="text-red-500">*</span></Label>
          <Input
            id="city"
            name="city"
            value={customerInfo.city}
            onChange={handleInputChange}
            placeholder="Praha"
            className="bg-background border-border/50 focus-visible:ring-primary/20 rounded-xl"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="postalCode" className="text-sm font-medium">PSČ <span className="text-red-500">*</span></Label>
          <Input
            id="postalCode"
            name="postalCode"
            value={customerInfo.postalCode}
            onChange={handleInputChange}
            placeholder="110 00"
            className="bg-background border-border/50 focus-visible:ring-primary/20 rounded-xl"
          />
        </div>
      </div>
    </motion.div>
  );
}

function DeliveryZones({ form, updateForm, handleInputChange, deliveryZones, subtotal }: Omit<DeliveryProps, 'stores'>) {
  const { selectedZone } = form;
  return (
    <div className="animate-fade-in-up">
      <h3 className="text-lg font-serif font-semibold mb-4">Zóny pro doručení</h3>
      {deliveryZones.length === 0 ? (
        <div className="p-6 rounded-2xl bg-muted/20 border border-dashed text-center">
          <p className="text-muted-foreground">
            Žádné možnosti doručení nejsou k dispozici.
          </p>
        </div>
      ) : (
        <div role="radiogroup" aria-label="Zóna doručení" className="grid grid-cols-1 gap-4">
          {deliveryZones.map(zone => {
            const isSelected = selectedZone === zone.id;
            const isFree = computeDeliveryFee('delivery', zone, subtotal) === 0;

            return (
              <label
                key={zone.id}
                className={`cursor-pointer focus-within:ring-2 focus-within:ring-primary relative overflow-hidden flex items-center p-5 rounded-2xl border transition-all duration-300 ${isSelected
                  ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20'
                  : 'border-border/50 bg-background hover:border-primary/50 hover:shadow-sm'
                  }`}>
                <input type="radio" className="sr-only" name="deliveryZones" value={zone.id} checked={selectedZone === zone.id} onChange={() => updateForm({ selectedZone: zone.id })} />
                <div className={`h-5 w-5 rounded-full border flex-shrink-0 flex items-center justify-center mr-4 transition-colors ${isSelected ? 'border-primary bg-primary' : 'border-muted-foreground bg-transparent'}`}>
                  {isSelected && <div className="h-2 w-2 rounded-full bg-white" />}
                </div>
                <div className="flex-1">
                  <p className={`font-semibold ${isSelected ? 'text-primary' : 'text-foreground'}`}>{zone.name}</p>
                  <p className="text-sm text-muted-foreground mt-0.5">{zone.time}</p>
                  {!!zone.freeOver && !isFree && (
                    <p className="text-xs text-primary/80 mt-1 font-medium bg-primary/5 inline-block px-2 py-0.5 rounded-md">
                      Zdarma od {zone.freeOver} Kč
                    </p>
                  )}
                </div>
                <div className="pl-4 text-right">
                  {isFree ? (
                    <span className="text-primary font-semibold text-sm bg-primary/10 px-3 py-1 rounded-full uppercase tracking-wider">Zdarma</span>
                  ) : (
                    <span className="font-semibold text-lg">{zone.price} Kč</span>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      )}
      {deliveryZones.length > 0 && <DeliveryAddress form={form} handleInputChange={handleInputChange} />}
    </div>
  );
}

export function DeliveryStep({ form, updateForm, stores, ...rest }: DeliveryProps) {
  const { deliveryType } = form;
  if (!rest.deliveryZones.length || !stores.length) {
    return (
      <div className="flex-1 space-y-6">
        {!rest.deliveryZones.length ? <>
          <h2 className="text-2xl font-serif font-bold flex items-center gap-2">
            <StoreIcon className="size-6 text-primary" /> Osobní odběr
          </h2>
          <PickupStores form={form} updateForm={updateForm} stores={stores} />
        </> : <DeliveryZones form={form} updateForm={updateForm} {...rest} />}
      </div>
    );
  }
  return (
    <div className="flex-1">
      <div className="mb-8">
        <h2 className="text-2xl font-serif font-bold flex items-center gap-2">
          <Truck className="h-6 w-6 text-primary" /> Zvolte způsob doručení
        </h2>
        <p className="text-muted-foreground mt-2">Jak se k vám květiny dostanou?</p>
      </div>

      {/* Delivery Type Toggle */}
      <div role="radiogroup" aria-label="Způsob doručení" className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <label
          className={`cursor-pointer focus-within:ring-2 focus-within:ring-primary flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all duration-300 ${deliveryType === 'delivery'
            ? 'border-primary bg-primary/5 shadow-md ring-1 ring-primary/20'
            : 'border-border/50 hover:border-primary/50 bg-background hover:shadow-sm'
            }`}>
          <input type="radio" className="sr-only" name="deliveryType" value="delivery" checked={deliveryType === 'delivery'} onChange={() => updateForm({ deliveryType: 'delivery' })} />
          <Truck className={`h-8 w-8 ${deliveryType === 'delivery' ? 'text-primary' : 'text-muted-foreground'}`} />
          <span className={`font-semibold text-lg ${deliveryType === 'delivery' ? 'text-primary' : 'text-foreground'}`}>
            Doručení kurýrem
          </span>
        </label>
        <label
          className={`cursor-pointer focus-within:ring-2 focus-within:ring-primary flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all duration-300 ${deliveryType === 'pickup'
            ? 'border-primary bg-primary/5 shadow-md ring-1 ring-primary/20'
            : 'border-border/50 hover:border-primary/50 bg-background hover:shadow-sm'
            }`}>
          <input type="radio" className="sr-only" name="deliveryType" value="pickup" checked={deliveryType === 'pickup'} onChange={() => {
            updateForm({ deliveryType: 'pickup', selectedZone: '' });
          }} />
          <StoreIcon className={`h-8 w-8 ${deliveryType === 'pickup' ? 'text-primary' : 'text-muted-foreground'}`} />
          <span className={`font-semibold text-lg ${deliveryType === 'pickup' ? 'text-primary' : 'text-foreground'}`}>
            Osobní odběr
          </span>
        </label>
      </div>

      <Separator className="mb-8" />
      {deliveryType === 'pickup'
        ? <PickupStores form={form} updateForm={updateForm} stores={stores} />
        : <DeliveryZones form={form} updateForm={updateForm} {...rest} />}
    </div>
  );
}
