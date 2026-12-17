import { useHomeData } from '@/hooks/useHomeData';
import { CATALOG_OCCASIONS } from '@/lib/catalogFilters';
import { normalizeHomePage } from '@/lib/homePage';
import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Sparkles, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type {
  HeroImageRatio,
  HeroSettings,
  HeroThemeContent,
  HeroThemeId,
} from '@/firebase/services/settingsService';
import {
  HERO_RATIO_OPTIONS,
  HERO_THEME_DEFAULTS,
  HERO_THEME_LABELS,
  heroSceneOf,
  nearestHeroRatio,
  resolveHeroTheme,
} from '@/lib/heroTheme';
import { PUBLISHABLE_SCENE_IDS, HERO_SCENES } from '@/lib/heroScenes';

type ImageField = 'desktopImage' | 'mobileImage';

interface HeroSettingsEditorProps {
  value: HeroSettings;
  legacyImages: string[];
  uploadingSlot: string | null;
  onChange: (next: HeroSettings) => void;
  onUpload: (theme: HeroThemeId, field: ImageField, file: File) => void;
  onRemove: (theme: HeroThemeId, field: ImageField) => void;
}

function ImageSlot({
  label, hint, image, busy, onUpload, onRemove,
}: {
  label: string;
  hint: string;
  image?: string;
  busy: boolean;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{label}</p>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        {image && (
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" title={`Удалить ${label.toLowerCase()}`} onClick={onRemove} disabled={busy}>
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      {/* Шахматка показывает, сохранилась ли прозрачность фона после загрузки. */}
      <div className="aspect-[4/3] overflow-hidden rounded-md border flex items-center justify-center bg-[length:16px_16px] bg-[linear-gradient(45deg,hsl(var(--muted))_25%,transparent_25%,transparent_75%,hsl(var(--muted))_75%),linear-gradient(45deg,hsl(var(--muted))_25%,transparent_25%,transparent_75%,hsl(var(--muted))_75%)] bg-[position:0_0,8px_8px]">
        {image ? <img src={image} alt={label} className="h-full w-full object-contain" /> : <ImageIcon className="h-7 w-7 text-muted-foreground/50" />}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        className="sr-only"
        onChange={event => {
          const file = event.target.files?.[0];
          if (file) onUpload(file);
          event.target.value = '';
        }}
      />
      <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => inputRef.current?.click()} disabled={busy}>
        <Upload className="mr-2 h-4 w-4" />{busy ? 'Загрузка...' : image ? 'Заменить' : 'Загрузить'}
      </Button>
    </div>
  );
}

export function HeroSettingsEditor({ value, legacyImages, uploadingSlot, onChange, onUpload, onRemove }: HeroSettingsEditorProps) {
  const editingTheme = value.mode === 'manual' ? value.selectedTheme : resolveHeroTheme(value).themeId;
  const defaults = HERO_THEME_DEFAULTS[editingTheme];
  const content = { ...defaults, ...value.themes[editingTheme] };
  // Одна картинка на все экраны; старая mobileImage показывается, только если другой нет.
  const themeImage = content.desktopImage || content.mobileImage;
  const scene = heroSceneOf(content);
  const { categories, loading, destinations } = useHomeData(normalizeHomePage({ hidden: ['blog', 'reviews', 'atelier'] }));

  const updateField = <K extends keyof HeroThemeContent>(field: K, fieldValue: HeroThemeContent[K]) => {
    onChange({
      ...value,
      themes: {
        ...value.themes,
        [editingTheme]: { ...value.themes[editingTheme], [field]: fieldValue },
      },
    });
  };

  const [ratioHint, setRatioHint] = useState<string | null>(null);
  useEffect(() => setRatioHint(null), [editingTheme]);

  /** Подбирает ближайшую пропорцию по реальным размерам картинки темы. */
  const fitRatioToImage = () => {
    if (!themeImage) { setRatioHint('Сначала загрузите изображение темы.'); return; }
    const img = new Image();
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) return;
      const aspect = img.naturalWidth / img.naturalHeight;
      const ratio = nearestHeroRatio(aspect);
      updateField('imageRatio', ratio);
      setRatioHint(`Изображение ${img.naturalWidth}×${img.naturalHeight} → ${ratio}`);
    };
    img.src = themeImage;
  };

  const resetText = () => {
    const { desktopImage, mobileImage, artMode, scene } = value.themes[editingTheme] ?? {};
    // Картинки при сбросе не трогаем — они уже сохранены в базе.
    onChange({
      ...value,
      themes: { ...value.themes, [editingTheme]: {
        ...(artMode && { artMode }), ...(scene && { scene }),
        ...(desktopImage && { desktopImage }),
        ...(mobileImage && { mobileImage }),
      } },
    });
  };

  return (
    <div className="space-y-8">
      <p className="text-xs text-muted-foreground">Изменения текста и сцены видны в предпросмотре. Загрузка и удаление картинок применяются сразу.</p>
      <section className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <h3 className="font-semibold">{HERO_THEME_LABELS[editingTheme]} · текст</h3>
          <div className="space-y-2"><Label htmlFor="hero-eyebrow">Надпись над заголовком</Label><Input id="hero-eyebrow" value={content.eyebrow} onChange={event => updateField('eyebrow', event.target.value)} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="hero-title">Заголовок</Label><Input id="hero-title" value={content.title} onChange={event => updateField('title', event.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="hero-highlight">Выделенная строка (курсив)</Label><Input id="hero-highlight" value={content.highlight} onChange={event => updateField('highlight', event.target.value)} /></div>
          </div>
          <div className="space-y-2"><Label htmlFor="hero-description">Описание</Label><Textarea id="hero-description" rows={3} value={content.description} onChange={event => updateField('description', event.target.value)} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="hero-primary">Кнопка каталога</Label><Input id="hero-primary" value={content.primaryLabel} onChange={event => updateField('primaryLabel', event.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="hero-secondary">Ссылка конструктора</Label><Input id="hero-secondary" value={content.secondaryLabel} onChange={event => updateField('secondaryLabel', event.target.value)} /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="hero-target">Куда ведёт кнопка каталога этой темы</Label>
              <select id="hero-target" value={content.primaryTarget ?? ''} className="w-full border rounded-md bg-background p-2 text-sm"
                onChange={event => updateField('primaryTarget', event.target.value)}>
                {editingTheme !== 'default' && value.presentations?.[editingTheme]?.optimized ? <>
                  <option value="">Сезонная подборка на главной</option>
                  <option value="catalog">Весь каталог</option>
                </> : <option value={content.primaryTarget === 'catalog' ? 'catalog' : ''}>Весь каталог</option>}
                <optgroup label="Категории">
                  {categories.map(c => <option key={c.id} value={'category:' + c.id}>{c.name}</option>)}
                </optgroup>
                <optgroup label="Поводы">
                  {CATALOG_OCCASIONS.map(o => <option key={o.key} value={'occasion:' + o.key}>{o.label}</option>)}
                </optgroup>
              </select>
              {content.primaryTarget && content.primaryTarget !== 'catalog' && !loading && !destinations.has(content.primaryTarget) && (
                <p className="text-sm text-amber-700">В подборке нет доступных товаров. Кнопка откроет весь каталог.</p>
              )}
            </div>
            <div className="space-y-2"><Label htmlFor="hero-signature-kicker">Подпись · строка</Label><Input id="hero-signature-kicker" value={content.signatureKicker} placeholder="Sezónní inspirace" onChange={event => updateField('signatureKicker', event.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="hero-signature-title">Подпись · название</Label><Input id="hero-signature-title" value={content.signatureTitle} placeholder="Podzimní harmonie" onChange={event => updateField('signatureTitle', event.target.value)} /></div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="hero-closing">Финальная фраза внизу главной</Label>
            <Input id="hero-closing" value={content.closingLine} placeholder="Podzim / v každé / kytici" onChange={event => updateField('closingLine', event.target.value)} />
            <p className="text-xs text-muted-foreground">Строки через «/». Вторая строка выводится курсивом в цвете темы.</p>
          </div>
          <div className="space-y-2"><Label htmlFor="hero-alt">Описание изображения (alt)</Label><Input id="hero-alt" value={content.imageAlt} onChange={event => updateField('imageAlt', event.target.value)} /></div>
          <Button type="button" variant="ghost" size="sm" onClick={resetText}>Вернуть стандартный текст и вид</Button>
        </div>

        <div className="min-w-0 space-y-5">
          <div className="space-y-3">
            <h3 className="font-semibold">Оформление справа от текста</h3>
            <div className="inline-flex rounded-md border bg-muted/40 p-1 text-sm">
              <button type="button" aria-pressed={!scene} onClick={() => updateField('artMode', 'image')} className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 ${!scene ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}><ImageIcon className="h-4 w-4" />Картинка</button>
              <button type="button" aria-pressed={Boolean(scene)} onClick={() => updateField('artMode', 'scene')} className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 ${scene ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}><Sparkles className="h-4 w-4" />Живая сцена</button>
            </div>
          </div>
          {scene ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">Сцена собрана из отдельных цветов, листьев и декора: каждый цветок отталкивается от курсора или пальца, при наведении на кнопку по сцене проходит волна. Картинки уже встроены в сайт — загружать ничего не нужно.</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {PUBLISHABLE_SCENE_IDS.map(id => (
                  <button key={id} type="button" aria-pressed={content.scene === id} onClick={() => updateField('scene', id)} className={`rounded-md border px-3 py-2 text-left text-sm transition-colors ${content.scene === id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'}`}>
                    <span className="block font-medium">{HERO_SCENES[id].label}</span>
                    <span className="block text-xs text-muted-foreground">{HERO_SCENES[id].hint}</span>
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">«Подпись · строка» и «Подпись · название» выводятся под кнопками, например «Halloween edition» и «31. října · Kvitko Sweet».</p>
            </div>
          ) : (
          <>
          <p className="text-xs text-muted-foreground">Одна картинка на все экраны. Лучше всего — букет на прозрачном фоне (PNG/WebP), как в осеннем примере. Сохраняется сразу при загрузке.</p>
          <div className="max-w-sm">
            <ImageSlot
              label="Картинка темы"
              hint="От 1200 px по высоте"
              image={themeImage}
              busy={uploadingSlot !== null}
              onUpload={file => onUpload(editingTheme, 'desktopImage', file)}
              onRemove={() => onRemove(editingTheme, content.desktopImage ? 'desktopImage' : 'mobileImage')}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="hero-fit">Размещение</Label>
              <select id="hero-fit" value={content.imageFit} onChange={event => updateField('imageFit', event.target.value as 'cover' | 'contain')} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="contain">Букет целиком (прозрачный фон)</option>
                <option value="cover">Фото на всю область</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
              <div>
                <Label htmlFor="hero-decor">Декор</Label>
                <p className="text-xs text-muted-foreground">Свечение, арка, подпись, наклон</p>
              </div>
              <Switch id="hero-decor" checked={content.decorations} disabled={content.imageFit === 'cover'} onCheckedChange={checked => updateField('decorations', checked)} />
            </div>
          </div>
          <div className="space-y-3 rounded-md border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium">Пропорция области</p>
                <p className="text-xs text-muted-foreground">«Авто» — ширина колонки и высота по экрану, как раньше.</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={fitRatioToImage}>По изображению</Button>
            </div>
            <select id="hero-ratio" aria-label="Пропорция области" value={content.imageRatio} onChange={event => updateField('imageRatio', event.target.value as HeroImageRatio)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              {HERO_RATIO_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            {ratioHint && <p className="text-xs text-muted-foreground">{ratioHint}</p>}
            {content.imageFit === 'cover' && <p className="text-xs text-muted-foreground">В режиме «Фото на всю область» картинка обрежется по краям, если её пропорция отличается от выбранной.</p>}
          </div>
          {editingTheme === 'default' && legacyImages.length > 0 && (
            <div className="space-y-2 border-t pt-4">
              <p className="text-sm font-medium">Ранее загруженные изображения</p>
              <div className="flex flex-wrap gap-2">
                {legacyImages.map((url, index) => (
                  <button key={`${url}-${index}`} type="button" title="Использовать как desktop изображение" onClick={() => updateField('desktopImage', url)} className="h-16 w-20 overflow-hidden rounded border hover:border-primary focus-visible:outline-primary">
                    <img src={url} alt={`Ранее загруженное ${index + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
          </>
          )}
        </div>
      </section>
    </div>
  );
}
