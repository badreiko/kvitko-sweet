import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Store, Truck, ExternalLink } from 'lucide-react';
import { useSiteTheme } from '@/context/SiteThemeContext';
import { useFulfillment } from '@/context/FulfillmentContext';
import { isFallbackSettings, updateSiteSettings, type SiteSettings } from '@/firebase/services/settingsService';
import { storeAddress, woltLink } from '@/lib/fulfillment';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

export function FulfillmentSettings({ activeZones }: { activeZones: number }) {
  const { settings, refresh } = useSiteTheme();
  const { stores, loading } = useFulfillment();
  const client = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(settings?.woltUrl ?? ''), [settings?.woltUrl]);
  const enabled = settings?.deliveryEnabled === true;
  const unavailable = !settings || isFallbackSettings(settings);
  const invalid = !!url.trim() && !woltLink(url);

  async function save(change: Pick<SiteSettings, 'deliveryEnabled' | 'woltUrl'>) {
    setSaving(true);
    try {
      await updateSiteSettings(change);
      await client.invalidateQueries({ queryKey: ['fulfillment'] });
      await refresh();
      toast.success('Настройки получения заказа сохранены');
    } catch {
      toast.error('Не удалось сохранить настройки получения заказа');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle>Способы получения заказа</CardTitle></CardHeader>
      <CardContent className="divide-y text-sm">
        {unavailable && !loading && <p role="alert">Настройки недоступны. Обновите страницу.</p>}
        <div className="flex items-center gap-3 pb-4">
          <Store className="size-5 shrink-0 text-primary" />
          <div className="flex-1"><strong>Самовывоз</strong>
            <p className="text-muted-foreground">{loading ? 'Загрузка…' : stores.length === 1 ? storeAddress(stores[0]) : 'Активных магазинов — ' + stores.length}</p>
          </div>
          <Link className="text-primary underline" to="/admin/stores">Магазины</Link>
        </div>
        <div className="flex items-center gap-3 py-4">
          <Truck className="size-5 shrink-0 text-primary" />
          <div className="flex-1">
            <label htmlFor="own-delivery" className="font-semibold">Собственная доставка</label>
            <p className="text-muted-foreground">{!activeZones ? 'Для доставки нужна активная зона.' : enabled
              ? 'Доступна на сайте и при оформлении заказа.'
              : 'Доставка выключена на всём сайте. Зоны, цены и фото сохранены.'} Изменение сохраняется сразу.</p>
          </div>
          <Switch id="own-delivery" checked={enabled} disabled={saving || unavailable || (!enabled && !activeZones)}
            onCheckedChange={deliveryEnabled => save({ deliveryEnabled })} />
        </div>
        {!loading && !stores.length && !(enabled && activeZones) && <p role="alert" className="py-3 text-amber-700">Нет способов получения. Покупатели не смогут оформить заказ.</p>}
        <div className="flex gap-3 pt-4">
          <ExternalLink className="size-5 shrink-0 text-primary" />
          <div className="flex-1 space-y-2">
            <label htmlFor="wolt-url" className="font-semibold">Партнёрская доставка через Wolt</label>
            <p className="text-muted-foreground">Заказ оформляется на Wolt. Чтобы скрыть ссылку, оставьте поле пустым и сохраните.</p>
            <div className="flex gap-2 flex-wrap">
              <Input id="wolt-url" type="url" className="min-w-40 flex-1" placeholder="https://wolt.com/…" value={url}
                disabled={saving || unavailable} aria-invalid={invalid} onChange={event => setUrl(event.target.value)} />
              <Button variant="outline" disabled={saving || unavailable || invalid || url.trim() === (settings?.woltUrl ?? '')}
                onClick={() => save({ woltUrl: woltLink(url) })}>Сохранить ссылку</Button>
            </div>
            {invalid && <p role="alert">Укажите ссылку на магазин на сайте https://wolt.com/</p>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
