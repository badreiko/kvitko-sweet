import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, GripVertical, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { productLimit } from '@/lib/cartUtils';
import { HERO_THEME_LABELS } from '@/lib/heroTheme';
import { deriveHomeEditorState } from '@/lib/optimizedPreview';
import { useHomeData } from '@/hooks/useHomeData';
import {
  HOME_BLOCKS, HOME_OCCASIONS, compactHomePage, deliveryLabel,
  moveItem, normalizeHomePage, type HomeBlock, type HomePageSettings,
} from '@/lib/homePage';
import type { Product } from '@/firebase/services/productService';
import type { HeroThemeId, ThemePresentation } from '@/firebase/services/settingsService';

const labels: Record<HomeBlock, string> = {
  hero: 'Главный баннер', benefits: 'Преимущества', occasions: 'Поводы', products: 'Популярные товары',
  delivery: 'Доставка', atelier: 'Свой букет', categories: 'Категории', reviews: 'Отзывы',
  blog: 'Блог', closing: 'Финальный баннер',
};

const modes: Partial<Record<HomeBlock, [string, string]>> = {
  benefits: ['С описаниями', 'Только заголовки'],
  occasions: ['Карточки', 'Короткие ссылки'],
  products: ['С описанием', 'Только заголовок'],
  delivery: ['С фото и зонами', 'Краткая сводка'],
  atelier: ['Открытый конструктор', 'С раскрытием'],
  reviews: ['До двух рядов', 'Один ряд'],
  blog: ['Три статьи', 'Одна статья'],
};

function toggle<T>(values: T[], id: T) {
  return values.includes(id) ? values.filter(value => value !== id) : [...values, id];
}

function Arrows({ index, total, name, move, disabled = false }: {
  index: number; total: number; name: string; move: (idx: number) => void; disabled?: boolean;
}) {
  return (
    <div className="flex shrink-0 gap-1">
      <Button type="button" className="size-8" size="icon" variant="ghost" aria-label={'Выше · ' + name}
        disabled={disabled || index === 0} onClick={() => move(index - 1)}><ArrowUp className="size-4" /></Button>
      <Button type="button" className="size-8" size="icon" variant="ghost" aria-label={'Ниже · ' + name}
        disabled={disabled || index === total - 1} onClick={() => move(index + 1)}><ArrowDown className="size-4" /></Button>
    </div>
  );
}

const selectStyle = 'block w-full min-w-0 max-w-full rounded-md border bg-background p-2 text-sm text-foreground';
type Update = (patch: Partial<HomePageSettings>) => void;

export function ProductPicker({ page, update, products, featured, seasonal = false, disabled = false }: {
  seasonal?: boolean;
  disabled?: boolean;
  page: Pick<HomePageSettings, 'pins' | 'productCount'>; update: Update; products: Product[]; featured: Product[];
}) {
  const { pins, productCount } = page;
  const remaining = products.filter(p => !pins.includes(p.id) && productLimit(p) > 0);
  return (
    <div className="space-y-3">
      {!seasonal && <>
      <p>Первые позиции закреплены вручную. Остальные места занимают доступные товары с отметкой «Doporučený produkt». На телефоне видны первые четыре.</p>
      <label className="flex items-center gap-3">Всего товаров
        <select className="rounded-md border bg-background p-2 disabled:opacity-50" value={productCount} disabled={disabled}
          onChange={e => update({ productCount: Number(e.target.value) })}>
          {Array.from({ length: 8 }, (_, i) => <option key={i} disabled={i + 1 < pins.length}>{i + 1}</option>)}
        </select>
      </label>
      </>}
      {pins.map((id, index) => {
        const product = products.find(p => p.id === id);
        const name = product?.name || 'Удалённый товар';
        return (
          <div className="flex items-center gap-2" key={id}>
            <span className="min-w-0 flex-1 break-words">{index + 1}. {name}
              {(!product || !productLimit(product)) && <span className="text-amber-700"> · пропущен</span>}
            </span>
            <Arrows name={name} index={index} total={pins.length} disabled={disabled} move={to => update({ pins: moveItem(pins, index, to) })} />
            <Button type="button" variant="ghost" size="icon" aria-label={'Открепить · ' + name} disabled={disabled}
              onClick={() => update({ pins: toggle(pins, id) })}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        );
      })}
      {pins.length < Math.min(4, productCount) && (
        <select className={selectStyle} aria-label="Закрепить товар" value="" disabled={disabled || !remaining.length}
          onChange={e => update({ pins: [...pins, e.target.value] })}>
          <option value="" disabled>{remaining.length ? 'Закрепить товар…' : 'Нет других доступных товаров'}</option>
          {remaining.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
      {seasonal && !!pins.length && <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => update({ pins: [] })}>Вернуть автоподбор</Button>}
      <p className="font-medium">{seasonal ? 'Подборка темы' : 'На витрине'}</p>
      <div className="flex flex-wrap gap-3">
        {featured.map(product => (
          <div key={product.id} className="w-24 space-y-1">
            <img className="aspect-square size-24 rounded-md object-cover" alt="" src={product.imageUrl} />
            <p className="text-xs break-words">{product.name}{seasonal && !pins.includes(product.id) && ' · Авто'}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HomePageEditor({
  value,
  onChange,
  themeId = 'default',
  presentation,
  deliveryEnabled,
  deliveryPhoto,
}: {
  value?: HomePageSettings;
  onChange: (page: HomePageSettings) => void;
  themeId?: HeroThemeId;
  presentation?: ThemePresentation;
  deliveryEnabled?: boolean;
  deliveryPhoto?: string;
}) {
  const [drag, setDrag] = useState<HomeBlock | null>(null);
  const [over, setOver] = useState<HomeBlock | null>(null);
  const page = normalizeHomePage(value);
  const isOptimized = Boolean(themeId !== 'default' && presentation?.optimized);
  const { effectivePage, orderLocked, productsLocked, blocks } = deriveHomeEditorState(page, {
    optimized: isOptimized,
    deliveryEnabled,
    photo: deliveryPhoto,
  });
  const seasonal = isOptimized && presentation ? { themeId, pins: presentation.pins } : undefined;
  const { products, categories, articles, reviews, zones, loading, error, featured, counts,
    occasions, flowers, posts, visible } = useHomeData(effectivePage, true, seasonal);
  const update: Update = patch => onChange({ ...page, ...patch });
  const active = HOME_BLOCKS.length - effectivePage.hidden.length;
  const productSlots = productsLocked && featured.length > effectivePage.productCount ? 4 : effectivePage.productCount;
  const summary: Partial<Record<HomeBlock, string>> = {
    products: featured.length + ' из ' + productSlots + ' мест',
    occasions: occasions.length + ' из ' + HOME_OCCASIONS.length + ' поводов',
    categories: categories.length + ' активных',
    reviews: reviews.length + ' в подборке',
    blog: posts.length + ' на главной из ' + articles.length,
    delivery: zones.length ? deliveryLabel(zones) : 'Адрес и часы работы',
    atelier: flowers.length + " видов цветов",
  };
  function options(key: HomeBlock): ReactNode {
    switch (key) {
      case 'hero': return 'Тема, подписи, изображения и переходы настраиваются на вкладке Hero. Палитра действует на весь сайт даже при скрытом баннере.';
      case 'closing': return 'Финальная фраза редактируется на вкладке Hero для каждой темы. Скрытие блока сохраняет текст.';
      case 'products': return (
        <div className="space-y-3">
          {productsLocked && (
            <p className="text-xs text-amber-800 dark:text-amber-300">
              Подборкой до 4 товаров управляет оптимизированная тема «{HERO_THEME_LABELS[themeId]}». Измените её в «Предпросмотр» → «Товары и фото» или переключите тему на «Исходная». Сохранённые настройки ниже остаются в запасе.
            </p>
          )}
          <ProductPicker page={page} products={products} featured={featured} update={update} disabled={productsLocked} />
        </div>
      );
      case 'categories': return <>Порядок, активность и фотографии задаются в разделе «Категории». {categories.map(c => c.name).join(' · ')}</>;
      case 'atelier': return 'Состав и цены берутся из раздела «Цветы». В свёрнутом виде можно показать фотографии с вкладки «Свой букет». Выбранный состав передаётся в полный конструктор.';
      case 'reviews': return 'Публикация доступна в разделе «Отзывы». Рейтинг берётся из десяти последних активных отзывов и появляется от трёх. Выключение раздела скрывает также рейтинг в баннере.';
      case 'occasions': return (
        <div className="space-y-2">
          {blocks.occasions.hiddenByTheme && (
            <p className="text-xs text-amber-800 dark:text-amber-300">
              Блок скрыт оформлением темы «{HERO_THEME_LABELS[themeId]}». Настройки сохранены и снова заработают в режиме «Исходная».
            </p>
          )}
          <p>Назначьте поводы в карточках товаров в поле «Podle příležitosti». Пустые подборки скрываются автоматически.</p>
          {HOME_OCCASIONS.map(({ key: id, label }) => (
            <label key={id} className="flex items-center gap-2">
              <input type="checkbox" checked={!page.disabledOccasions.includes(id)} disabled={blocks.occasions.hiddenByTheme}
                onChange={() => update({ disabledOccasions: toggle(page.disabledOccasions, id) })} />
              {label} · {counts[id]} {!counts[id] && !loading && <span className="text-amber-700">нет товаров</span>}
            </label>
          ))}
        </div>
      );
      case 'benefits': return page.benefits.map((item, index) => index === 2 && !zones.length
        ? <p key={index}>Третье преимущество автоматически показывает магазин и самовывоз. Тексты доставки сохранены.</p>
        : (
        <div key={index} className="grid gap-2 md:grid-cols-2">
          {(['title', 'text'] as const).map(field => (
            <Input key={field} value={item[field]} maxLength={field === 'title' ? 65 : 140}
              aria-label={(field === 'title' ? 'Заголовок ' : 'Описание ') + (index + 1)}
              placeholder={field === 'text' ? 'Описание' : index === 2 ? deliveryLabel(zones) : 'Заголовок'}
              onChange={e => update({ benefits: page.benefits.map((row, i) => index === i ? { ...row, [field]: e.target.value } : row) })} />
          ))}
        </div>
      ));
      case 'delivery': return !zones.length ? (
        <p>Показаны адрес и часы работы магазина. Фотографии можно изменить на вкладке «Доставка». Включить услугу можно в разделе «Настройки доставки».</p>
      ) : (
        <>
          <p>Срок, цена и порог бесплатной доставки берутся из активных зон. Фото для полной версии загружаются на вкладке «Доставка».</p>
          <label className="block">Заказ до этого времени для доставки сегодня
            <Input className="max-w-40 mt-1" type="time" value={page.cutoff} onChange={e => update({ cutoff: e.target.value })} />
          </label>
          <p>Пустое поле скрывает обещание. Это текст витрины, он не ограничивает приём заказов.</p>
        </>
      );
      case 'blog': return (
        <>
          {blocks.blog.hiddenByTheme && (
            <p className="text-xs text-amber-800 dark:text-amber-300">
              Блок скрыт оформлением темы «{HERO_THEME_LABELS[themeId]}». Настройки сохранены и снова заработают в режиме «Исходная».
            </p>
          )}
          <p>Выберите первую статью. Остальные берутся по дате публикации. Если материалов меньше выбранного количества, раздел скрыт.</p>
          {page.articleId && !articles.some(p => p.id === page.articleId) && !loading && <p className="text-amber-700">Статья недоступна, будет показана последняя публикация.</p>}
          <select className={selectStyle} aria-label="Главная статья" value={page.articleId} disabled={blocks.blog.hiddenByTheme}
            onChange={e => update({ articleId: e.target.value })}>
            <option value="">Последняя публикация</option>
            {articles.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </>
      );
    }
  }

  return (
    <div className="space-y-4">
      {isOptimized && (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30 p-3.5 text-sm space-y-1">
          <p className="font-medium text-amber-950 dark:text-amber-200">
            Для темы «{HERO_THEME_LABELS[themeId]}» включено оптимизированное оформление
          </p>
          <p className="text-amber-900/90 dark:text-amber-300/90">
            Тема задаёт порядок блоков, скрывает «Поводы» и «Блог», фиксирует компактный вид части секций и выбирает до 4 товаров. Сохранённые настройки структуры не удаляются и вернутся при отключении.
          </p>
          <p className="text-xs text-amber-900/80 dark:text-amber-300/80">
            Изменить оформление можно в «Предпросмотр» → «Исходная» (вернуть полную структуру) или «Товары и фото» (настроить подборку товаров темы).
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">Включено блоков · {active} из {HOME_BLOCKS.length}</h3>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={orderLocked} onClick={() => onChange(compactHomePage(page))}>Компактная раскладка</Button>
          <Button type="button" variant="outline" size="sm" disabled={orderLocked} onClick={() => update({ order: [...HOME_BLOCKS], hidden: [], compact: [] })}>Исходная раскладка</Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {orderLocked
          ? 'Порядок и часть форматов сейчас задаются выбранной темой. Раскройте строку, чтобы посмотреть или отредактировать доступные настройки.'
          : 'Меняйте порядок стрелками или перетаскиванием. Раскройте строку для настройки. Раскладки меняют порядок, видимость и формат, сохраняя ваш контент.'}
      </p>
      {loading && <p role="status">Обновляем данные витрины…</p>}
      {error && <p role="alert" className="text-amber-700">Не все данные загрузились. Проверьте подборки после обновления страницы.</p>}
      {!loading && !visible.length && <p role="alert" className="text-amber-700">Включённые блоки пока пусты. Покупатель увидит только переход в каталог.</p>}
      <ol className="space-y-2">
        {effectivePage.order.map((key, index) => {
          const blockState = blocks[key];
          const enabled = blockState.enabled;
          const mode = key === 'delivery' && !zones.length ? ['С фото и адресом', 'Краткая сводка'] : modes[key];
          const title = key === 'delivery' && !zones.length ? 'Магазин' : labels[key];
          return (
            <li key={key} className={'rounded-xl border p-3 ' + (over === key ? 'border-primary bg-primary/5' : '') + (blockState.hiddenByTheme ? ' bg-muted/30' : '')}
              onDragOver={e => { if (!orderLocked && drag) { e.preventDefault(); setOver(key); } }}
              onDrop={e => {
                e.preventDefault();
                if (!orderLocked && drag) update({ order: moveItem(page.order, page.order.indexOf(drag), index) });
                setDrag(null);
                setOver(null);
              }}>
              <div className="flex items-start gap-1 sm:gap-3">
                <span draggable={!orderLocked}
                  className={`hidden sm:flex items-center gap-1 text-muted-foreground h-8 ${orderLocked ? 'opacity-50' : 'cursor-grab'}`}
                  onDragStart={e => { if (orderLocked) return; setDrag(key); e.dataTransfer.setData('text/plain', key); }}
                  onDragEnd={() => { setDrag(null); setOver(null); }}>
                  <GripVertical className="size-4" />{index + 1}
                </span>
                <details className="group min-w-0 flex-1">
                  <summary className="list-none flex flex-wrap items-center gap-x-2 gap-y-1 cursor-pointer min-h-8 py-1 text-sm">
                    <ChevronDown className="size-4 group-open:rotate-180" />
                    <span className={enabled ? 'font-medium' : 'text-muted-foreground'}>{title}</span>
                    {blockState.hiddenByTheme && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                        Скрыт оформлением темы
                      </span>
                    )}
                    {!blockState.hiddenByTheme && mode && (
                      <span className="text-xs text-muted-foreground">
                        {mode[blockState.compact ? 1 : 0]}
                        {blockState.compactLockedByTheme && ' · задано темой'}
                      </span>
                    )}
                    {!loading && !blockState.hiddenByTheme && summary[key] && <span className="text-xs text-muted-foreground">{summary[key]}</span>}
                    {!loading && enabled && !visible.includes(key) && <span className="text-xs text-amber-700">Скрыт до наполнения</span>}
                  </summary>
                  <div className="mt-3 space-y-3 border-t pt-3 text-sm sm:pr-3 w-[calc(100%+7rem)] sm:w-full">
                    {mode && <select className={selectStyle} aria-label={'Вид · ' + title}
                      value={blockState.compact ? 'short' : 'full'}
                      disabled={blockState.hiddenByTheme || blockState.compactLockedByTheme}
                      onChange={() => update({ compact: toggle(page.compact, key) })}>
                      <option value="full">{mode[0]}</option>
                      <option value="short">{mode[1]}</option>
                    </select>}
                    {options(key)}
                  </div>
                </details>
                <Arrows name={title} index={index} total={effectivePage.order.length} disabled={orderLocked}
                  move={to => update({ order: moveItem(page.order, index, to) })} />
                <Switch className="mt-1" aria-label={'Показывать · ' + title} checked={enabled}
                  disabled={blockState.hiddenByTheme || (enabled && active === 1)}
                  onCheckedChange={() => update({ hidden: toggle(page.hidden, key) })} />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
