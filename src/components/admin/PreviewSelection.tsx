import type { Category } from '@/firebase/services/categoryService';
import type { Product } from '@/firebase/services/productService';
import { PRESENTATION_COUNTS } from '@/lib/heroTheme';
import { ProductPicker } from './HomePageEditor';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export interface PreviewCatalog {
  products: Product[];
  categories: Category[];
  photo?: string;
  setPhoto: (url?: string) => void;
}

export function PreviewSelection({ catalog, picks, pins, setPins, count, setCount, close, pickup }: {
  catalog: PreviewCatalog; picks: Product[]; pins: string[]; setPins: (ids: string[]) => void;
  count: number; setCount: (count: number) => void;
  close: () => void; pickup: boolean;
}) {
  return (
    <div className="absolute inset-y-0 right-0 z-10 w-full max-w-sm overflow-y-auto rounded-lg border bg-background p-4 shadow-xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">Подборка этой темы</h3>
        <Button type="button" size="sm" onClick={close}>Готово</Button>
      </div>
      <p className="text-sm text-muted-foreground">Закрепите до четырёх товаров в нужном порядке. Остальные подбираются сами по полю «Sezóna» в карточке товара: сначала сезон темы, потом круглогодичные, потом товары без отметки. Товары только другого сезона не показываются.</p>
      <label className="flex items-center gap-3 text-sm">Товаров в блоке
        <select className="rounded-md border bg-background p-2" value={count} onChange={e => setCount(Number(e.target.value))}>
          {PRESENTATION_COUNTS.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      {picks.length < count && <p className="text-xs text-muted-foreground">Сейчас подходит {picks.length}. Блок дополнится, когда в каталоге появятся новые товары.</p>}
      <div className="text-sm">
        <ProductPicker seasonal page={{ pins, productCount: count }} products={catalog.products} featured={picks}
          update={patch => { if (patch.pins) setPins(patch.pins); }} />
        {!picks.length && <p>Нет совпадений. Останутся доступные товары обычной витрины.</p>}
      </div>
      {pickup && <div className="space-y-2 border-t pt-3">
        <p className="text-sm font-medium">Фото магазина для всех шести тем</p>
        {catalog.photo ? <div className="flex gap-2 items-center">
          <img alt="Магазин" className="w-24 rounded-md" src={catalog.photo} />
          <Button type="button" variant="outline" size="sm" onClick={() => catalog.setPhoto()}>Убрать фото</Button>
        </div> : <input className="w-full text-sm" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Примерить фото магазина"
          onChange={event => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
              toast.error('Выберите фото JPG, PNG или WebP');
              return;
            }
            catalog.setPhoto(URL.createObjectURL(file));
          }} />}
      </div>}
      <p className="text-xs text-muted-foreground">Фото только для примерки. Для витрины используется фото из раздела «Доставка».</p>
    </div>
  );
}
