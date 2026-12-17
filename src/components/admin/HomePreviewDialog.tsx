import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Menu, Monitor, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { HERO_THEME_LABELS, presentationCount } from '@/lib/heroTheme';
import type { HeroSettings, HeroThemeId, ThemePresentation } from '@/firebase/services/settingsService';
import { configureTheme, initialPreviewStyle, type HomePreview, type PreviewDisplay } from '@/lib/homePreview';
import { previewProducts } from '@/lib/optimizedPreview';
import { PreviewSelection, type PreviewCatalog } from './PreviewSelection';

function PreviewFrame({ draft, mobile, display }: { draft: HomePreview; mobile: boolean; display?: PreviewDisplay }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(1);
  const [ready, setReady] = useState(0);
  const width = mobile ? 390 : 1440;
  const height = mobile ? 844 : 900;

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setScale(Math.min(1, entry.contentRect.width / width, entry.contentRect.height / height));
    });
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, [width, height]);

  useLayoutEffect(() => {
    function onReady(event: MessageEvent) {
      if (event.origin === location.origin && event.source === frame.current?.contentWindow && event.data?.type === 'home-ready') {
        setReady(count => count + 1);
      }
    }
    window.addEventListener('message', onReady);
    return () => window.removeEventListener('message', onReady);
  }, []);

  const sent = useRef<{ draft: HomePreview; ready: number }>();
  useLayoutEffect(() => {
    // При смене версии передаём раскладку и оформление одним сообщением.
    const changed = sent.current?.draft !== draft || sent.current.ready !== ready;
    if (!changed && !display) return;
    const message = changed ? { type: 'home-draft', draft, display } : { type: 'home-display', display };
    frame.current?.contentWindow?.postMessage(message, location.origin);
    sent.current = { draft, ready };
  }, [draft, display, ready]);

  return (
    <div ref={box} className="min-h-0 min-w-0 overflow-hidden rounded-lg bg-muted flex items-center justify-center">
      <div className="shrink-0 shadow-xl" style={{ width: width * scale, height: height * scale }}>
        <iframe ref={frame} title="Предпросмотр главной страницы" src="/?home-preview"
          style={{ width, height, transformOrigin: 'top left', transform: 'scale(' + scale + ')' }}
          className="border-0 bg-background" />
      </div>
    </div>
  );
}

export function HomePreviewDialog({ draft, theme: id, catalog, onApply }: {
  draft: HomePreview; theme: HeroThemeId; catalog?: PreviewCatalog;
  onApply: (hero: HeroSettings) => void;
}) {
  const [open, setOpen] = useState(false);
  const hero = draft.heroSettings;
  const current = id !== 'default' ? hero?.presentations?.[id] : undefined;
  const [mobile, setMobile] = useState(false);
  const [menu, setMenu] = useState(false);
  const [optimized, setOptimized] = useState(!!catalog);
  const [editing, setEditing] = useState(false);
  const [pins, setPins] = useState<string[]>([]);
  const [count, setCount] = useState(presentationCount(current));
  const picks = useMemo(() => catalog && optimized ?
    previewProducts(catalog.products, catalog.categories, id, pins, count) : [],
    [catalog, optimized, id, pins, count]);
  const [style, setStyle] = useState<ThemePresentation['style']>('base');
  const shown = useMemo(() => {
    if (!catalog || !hero || id === 'default') return draft;
    return {
      ...draft,
      heroSettings: configureTheme(hero, id, { style, optimized, pins, count }),
      sectionImages: optimized && catalog.photo && !draft.deliveryEnabled
        ? { ...draft.sectionImages, deliverySection: [catalog.photo] } : draft.sectionImages,
    };
  }, [draft, catalog, hero, id, style, optimized, pins, count]);
  const changed = current && (current.style !== style || current.optimized !== optimized || presentationCount(current) !== count ||
    JSON.stringify(current.pins) !== JSON.stringify(pins));
  const apply = () => {
    if (shown.heroSettings) {
      onApply(shown.heroSettings);
      setOpen(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={next => {
      setOpen(next);
      if (next) {
        setMenu(false);
        setEditing(false);
        setPins(current?.pins ?? []);
        setCount(presentationCount(current));
        setOptimized(current?.optimized ?? !!catalog);
        setStyle(current?.style ?? initialPreviewStyle(id));
      }
    }}>
      <DialogTrigger asChild><Button type="button" variant="outline"><Monitor className="mr-2 size-4" />Предпросмотр</Button></DialogTrigger>
      <DialogContent className="z-[100] h-[94dvh] max-w-[96vw] grid-rows-[auto_minmax(0,1fr)] p-3 sm:p-5">
        <div className="flex max-h-[45dvh] flex-wrap gap-3 justify-between items-center overflow-y-auto pr-8">
          <div>
            <DialogTitle>Предпросмотр · {HERO_THEME_LABELS[id]}</DialogTitle>
            <DialogDescription>
              {catalog?.photo && optimized ? 'Фото только для примерки.' : 'Покупки и переходы отключены.'}
            </DialogDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {catalog && <>
              <div role="group" aria-label="Версия главной" className="flex rounded-md bg-muted p-0.5">
                {([false, true] as const).map(value => (
                  <Button key={String(value)} type="button" size="sm" className="h-7 px-2" aria-pressed={optimized === value}
                    variant={optimized === value ? 'default' : 'ghost'}
                    onClick={() => { setEditing(false); setOptimized(value); }}>
                    {value ? 'Оптимизированная' : 'Исходная'}
                  </Button>
                ))}
              </div>
              <Button type="button" variant="outline" size="sm" disabled={!optimized} aria-expanded={editing}
                onClick={() => setEditing(!editing)}>Товары и фото</Button>
            </>}
            {catalog && <>
              <select aria-label="Оформление страницы" className="h-8 rounded-md border bg-background px-2 text-sm"
                value={style} onChange={event => setStyle(event.target.value as PreviewDisplay['style'])}>
                <option value="base">Базовое</option>
                <option value="seasonal">Сезонное</option>
                <option value="festive">Праздничное</option>
              </select>
              <Button type="button" size="sm" aria-pressed={menu} variant={menu ? 'default' : 'outline'} onClick={() => setMenu(!menu)}>
                <Menu className="size-4" />Меню
              </Button>
            </>}
            {changed && <Button type="button" size="sm" onClick={apply}>Выбрать вариант</Button>}
            <div className="flex gap-2">
              <Button type="button" size="sm" aria-pressed={!mobile} variant={mobile ? 'outline' : 'default'} onClick={() => setMobile(false)}>
                <Monitor className="size-4 mr-2" />1440 × 900
              </Button>
              <Button type="button" size="sm" aria-pressed={mobile} variant={mobile ? 'default' : 'outline'} onClick={() => setMobile(true)}>
                <Smartphone className="size-4 mr-2" />390 × 844
              </Button>
            </div>
          </div>
        </div>
        <div className="relative grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)]">
          <PreviewFrame draft={shown} mobile={mobile}
            display={catalog ? { style, optimized, mobile, menu: menu ? (mobile ? 'mobile' : 'desktop') : 'closed' } : undefined} />
          {editing && catalog && <PreviewSelection catalog={catalog} picks={picks} pins={pins} setPins={setPins} count={count} setCount={setCount}
            pickup={!draft.deliveryEnabled} close={() => setEditing(false)} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
