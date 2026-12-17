import { useFulfillment } from '@/context/FulfillmentContext';
import { Store } from 'lucide-react';
import { ShopInfo } from '@/components/ShopInfo';
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from 'framer-motion';
import { SpringBouquet } from '@/assets';
import { FadeSlider } from '@/components/FadeSlider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import MagneticButton from '@/components/MagneticButton';
import { sharedThreshold, deliveryLabel } from '@/lib/homePage';
import type { DeliveryZone } from '@/firebase/services/deliverySettingsService';
import homeFastDeliveryIcon from '@/assets/icons/home/home-fast-delivery.webp';
import { useSiteTheme } from '@/context/SiteThemeContext';

export function HomeDelivery({ zones, images, fallback, cutoff, compact }: {
  zones: DeliveryZone[];
  images: string[];
  fallback?: string;
  cutoff: string;
  compact: boolean;
}) {
  const { stores } = useFulfillment();
  const pickup = !zones.length;
  const { presentation, mobile } = useSiteTheme();
  const previewPhoto = pickup && presentation?.optimized && mobile && !compact && images[0];
  const pragueZones = zones.filter(z => z.type === 'prague');
  const surroundingZones = zones.filter(z => z.type === 'surrounding');
  const threshold = sharedThreshold(zones);
  const pragueFreeThreshold = sharedThreshold(pragueZones);
  const surroundingFreeThreshold = sharedThreshold(surroundingZones);
  const delivery = deliveryLabel(zones);
  const pragueFrom = pragueZones.length ? Math.min(...pragueZones.map(z => z.price)) : null;
  const surroundingFrom = surroundingZones.length ? Math.min(...surroundingZones.map(z => z.price)) : null;
  return (
    <section className={compact ? "py-8 relative overflow-hidden" : "py-14 md:py-20 relative overflow-hidden"}>
      {/* Тёплые пятна света из палитры темы */}
      <div className="absolute top-0 right-0 w-[700px] h-[700px] rounded-full blur-[120px] -z-10 translate-x-1/3 -translate-y-1/3 pointer-events-none" style={{ background: 'color-mix(in srgb, var(--theme-warm) 45%, transparent)' }} />
      <div className="absolute bottom-0 left-0 w-[520px] h-[520px] rounded-full blur-[100px] -z-10 -translate-x-1/3 translate-y-1/3 pointer-events-none" style={{ background: 'color-mix(in srgb, var(--theme-blush) 70%, transparent)' }} />

      <div className="container-custom">
        {/* ТЕЛЕФОН: компактная карточка с ценами — раньше была только
            зелёная плашка без зон и цен. */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className={`rounded-[28px] border border-season-line bg-background/80 p-6 shadow-lg ${compact ? "max-w-2xl mx-auto" : "md:hidden"}`}
        >
          {previewPhoto && <img className="mb-5 aspect-video w-full rounded-2xl object-cover" src={previewPhoto} alt="Naše prodejna" />}
          {pickup ? <ShopInfo /> : <>
          <p className="season-eyebrow mb-3">Naše služby</p>
          <h2 className="text-3xl font-serif font-bold tracking-tight mb-3">
            Doručení s <span className="text-season-accent italic">láskou</span>
          </h2>
          <p className="text-sm text-muted-foreground mb-5">
            {delivery}. Každou kytici vezeme osobně, aby dorazila v dokonalém stavu.
          </p>
          {cutoff && <div className="inline-flex items-center gap-2 rounded-full border border-season-line bg-season-soft px-3 py-1.5 mb-5">
            <span className="w-2 h-2 shrink-0 rounded-full bg-season-clay animate-pulse" />
            <span className="text-xs font-medium">
              Objednávka do <span className="font-bold text-season-clay">{cutoff}</span> — doručení <span className="font-bold">ještě dnes</span>
            </span>
          </div>}
          <dl className="divide-y divide-border/60 rounded-2xl border border-season-line bg-background/70 mb-5 text-sm">
            {pragueFrom !== null && (
              <div className="flex justify-between gap-3 px-4 py-3"><dt>Praha</dt><dd className="font-semibold whitespace-nowrap">od {pragueFrom} Kč</dd></div>
            )}
            {surroundingFrom !== null && (
              <div className="flex justify-between gap-3 px-4 py-3"><dt>Okolí Prahy</dt><dd className="font-semibold whitespace-nowrap">od {surroundingFrom} Kč</dd></div>
            )}
            {threshold !== null && (
              <div className="flex justify-between items-center gap-3 px-4 py-3">
                <dt>Od {threshold} Kč</dt>
                <dd><span className="rounded-full bg-season-accent px-2.5 py-0.5 text-xs font-semibold text-white">Zdarma</span></dd>
              </div>
            )}
          </dl>
          <Button size="lg" className="rounded-full w-full" asChild>
            <Link to="/delivery">
              Více o dopravě
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          </>}
        </motion.div>

        {/* КОМПЬЮТЕР */}
        {!compact && <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-10%" }}
          transition={{ duration: 0.8 }}
          className="hidden md:block rounded-[36px] border border-season-line bg-background/70 backdrop-blur-xl p-8 lg:p-12"
          style={{ boxShadow: '0 25px 50px -20px var(--theme-shadow)' }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
            <div className="order-2 lg:order-1 relative">
              {/* Фото заполняет рамку целиком — раньше оно вписывалось
                  и по бокам оставались пустые поля. */}
              <div className="rounded-3xl overflow-hidden shadow-lg aspect-[4/3] relative group">
                <FadeSlider
                  images={images}
                  fallbackImage={fallback || SpringBouquet}
                  interval={5000}
                  alt={pickup ? "Květiny z naší prodejny" : "Doručení květin"}
                  fit="cover"
                  className="w-full h-full group-hover:scale-[1.03] transition-transform duration-1000 ease-out"
                />
                <div className="absolute bottom-5 left-5 bg-background/90 backdrop-blur-md px-4 py-3 rounded-2xl shadow-lg border border-season-line">
                  <div className="flex items-center gap-3">
                    <div className="bg-season-soft p-2.5 rounded-xl">
                      {pickup ? <Store className="size-7 text-season-accent" /> : <img src={homeFastDeliveryIcon} alt="" aria-hidden="true" className="h-7 w-7 object-contain" />}
                    </div>
                    <div>
                      <p className="font-bold text-foreground leading-tight">{pickup ? stores.length ? 'Osobní odběr' : 'Prodejna' : 'Expresní'}</p>
                      <p className="text-sm text-muted-foreground w-max">{pickup ? 'Praha 4 · Nusle' : 'doručení po Praze'}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="order-1 lg:order-2 space-y-6">
              {pickup ? <ShopInfo /> : <>
              <div>
                <p className="season-eyebrow mb-4">Naše služby</p>
                <h2 className="text-4xl font-serif font-bold text-foreground tracking-tight mb-4">
                  Doručení s <span className="text-season-accent italic">láskou</span>
                </h2>
                <p className="text-base lg:text-lg text-muted-foreground leading-relaxed">
                  Každou kytici doručujeme osobně a s maximální péčí. Vaše květiny dorazí přesně na čas, v dokonalém stavu a plné svěžesti.
                </p>
                {/* Cutoff: «успею получить сегодня?» — главный вопрос перед оплатой. */}
                {cutoff && <div className="mt-5 inline-flex items-center gap-3 rounded-full border border-season-line bg-season-soft px-4 py-2">
                  <span className="w-2 h-2 rounded-full bg-season-clay animate-pulse" />
                  <p className="text-sm font-medium text-foreground">
                    Objednávka do <span className="font-bold text-season-clay">{cutoff}</span> — doručení <span className="font-bold">ještě dnes</span>
                  </p>
                </div>}
              </div>

              <div className="rounded-3xl p-2 border border-season-line bg-background/60">
                <Tabs defaultValue={pragueZones.length ? "prague" : "surroundings"} className="w-full">
                  {/* Вкладку «Okolí» показываем, только если такие зоны есть. */}
                  {surroundingZones.length > 0 && pragueZones.length > 0 && (
                    <TabsList className="grid w-full grid-cols-2 p-1 bg-transparent h-12">
                      <TabsTrigger value="prague" className="rounded-2xl text-base font-medium data-[state=active]:bg-background data-[state=active]:shadow-md">Praha</TabsTrigger>
                      <TabsTrigger value="surroundings" className="rounded-2xl text-base font-medium data-[state=active]:bg-background data-[state=active]:shadow-md">Okolí</TabsTrigger>
                    </TabsList>
                  )}
                  {([
                    ['prague', pragueZones, pragueFreeThreshold],
                    ['surroundings', surroundingZones, surroundingFreeThreshold],
                  ] as const).map(([value, zones, freeOver]) => (
                    <TabsContent key={value} value={value} className="mt-0 px-5 py-4 data-[state=active]:animate-in data-[state=active]:fade-in-50 duration-500">
                      <div className="space-y-4">
                        {zones.map(zone => (
                          <div key={zone.id} className="flex justify-between items-center group/item">
                            <span className="text-foreground/80 group-hover/item:text-season-accent transition-colors">
                              {zone.name} <span className="text-muted-foreground text-sm ml-1">({zone.time}){freeOver === null && !!zone.freeOver && <span className="block text-xs">Zdarma od {zone.freeOver} Kč</span>}</span>
                            </span>
                            <div className="flex-1 border-b border-dashed border-border/60 mx-4" />
                            <span className="font-bold text-foreground whitespace-nowrap">{zone.price} Kč</span>
                          </div>
                        ))}
                        {freeOver !== null && (
                          <div className="flex justify-between items-center pt-3 border-t border-border/60">
                            <span className="font-medium text-foreground">Objednávka od {freeOver} Kč</span>
                            <span className="rounded-full bg-season-accent px-2.5 py-0.5 text-xs font-semibold text-white">Zdarma</span>
                          </div>
                        )}
                      </div>
                    </TabsContent>
                  ))}
                </Tabs>
              </div>

              <MagneticButton>
                <Button variant="outline" size="lg" className="rounded-full px-8 h-12 bg-background/60 border-season-line hover:bg-background hover:text-season-accent transition-all shadow-sm" asChild>
                  <Link to="/delivery">
                    Zobrazit všechny zóny
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </MagneticButton>
              </>}
            </div>
          </div>
        </motion.div>}
      </div>
    </section>
  );
}
