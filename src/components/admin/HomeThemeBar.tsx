import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { HomePreviewDialog } from './HomePreviewDialog';
import { useHomeCatalog } from '@/hooks/useHomeData';
import { homePreviewData, prepareCalendar, prepareTheme, selectHomeTheme } from '@/lib/homePreview';
import {
  conflictingPeriods, formatDayMonth, parseDayMonth, HERO_HOLIDAY_IDS, HERO_SEASON_IDS,
  HERO_THEME_IDS, HERO_THEME_LABELS, isHeroThemeReady, resolveHeroTheme, SEASON_PERIODS,
} from '@/lib/heroTheme';
import { restoreHomeDraft, type HomeDraft } from '@/lib/homeDraft';
import type { HeroHolidayPeriod, HeroSettings, HeroThemeId, SeasonalTheme, SiteSettings } from '@/firebase/services/settingsService';

function DayMonthInput({ id, value, disabled, onCommit }: {
  id: string;
  value: string;
  disabled?: boolean;
  onCommit: (next: string) => void;
}) {
  const [draft, setDraft] = useState(formatDayMonth(value));
  useEffect(() => setDraft(formatDayMonth(value)), [value]);
  const parsed = parseDayMonth(draft);
  return (
    <Input
      id={id}
      value={draft}
      disabled={disabled}
      aria-label={HERO_THEME_LABELS[id.split('-')[0] as HeroThemeId] + (id.endsWith('start') ? ' · начало' : ' · конец')}
      inputMode="numeric"
      placeholder="ДД.ММ"
      aria-invalid={!parsed}
      className={`h-9 w-[5.5rem] text-center ${parsed ? '' : 'border-destructive focus-visible:ring-destructive'}`}
      onChange={event => {
        setDraft(event.target.value);
        const next = parseDayMonth(event.target.value);
        if (next) onCommit(next);
      }}
      onBlur={() => { if (!parsed) setDraft(formatDayMonth(value)); }}
    />
  );
}

function PeriodRow({ id, period, ready, change }: {
  id: SeasonalTheme; period: HeroHolidayPeriod; ready: boolean;
  change: (period: HeroHolidayPeriod) => void;
}) {
  const enabled = period.enabled && ready;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Switch id={'period-' + id} checked={enabled}
        onCheckedChange={checked => change({ ...period, enabled: checked })} />
      <Label htmlFor={'period-' + id} className="w-24">{HERO_THEME_LABELS[id]}</Label>
      <DayMonthInput id={id + '-start'} value={period.start} disabled={!enabled}
        onCommit={start => change({ ...period, start })} />
      <span>–</span>
      <DayMonthInput id={id + '-end'} value={period.end} disabled={!enabled}
        onCommit={end => change({ ...period, end })} />
    </div>
  );
}

interface Props {
  settings: SiteSettings;
  saved: SiteSettings;
  onChange: (hero: HeroSettings) => void;
  onRestore: (patch: HomeDraft) => void;
}

export function HomeThemeBar({ settings, saved, onChange, onRestore }: Props) {
  const { products, categories } = useHomeCatalog();
  const [photo, setPhoto] = useState<string>();
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);
  const home = homePreviewData(settings);
  const hero = home.heroSettings;
  const published = resolveHeroTheme(saved.heroSettings, saved.sectionImages).themeId;
  const active = resolveHeroTheme(hero, settings.sectionImages).themeId;
  const auto = hero.mode === 'auto';
  const seasons = hero.seasons ?? SEASON_PERIODS;
  const conflict = conflictingPeriods(hero);
  const catalog = active !== 'default' && hero.presentations?.[active]
    ? { products: products.data ?? [], categories: categories.data ?? [], photo, setPhoto } : undefined;
  const withScene = (id: SeasonalTheme, period: HeroHolidayPeriod) =>
    period.enabled && !isHeroThemeReady(hero, id) ? prepareTheme(home, id) : hero;

  return (
    <section className="mb-5 space-y-3">
      <div className="flex flex-wrap gap-2 justify-between items-center">
        <p className="text-sm">На сайте · <strong>{HERO_THEME_LABELS[published]}</strong>
          {published !== active && <> → выбрана <strong>{HERO_THEME_LABELS[active]}</strong></>}
        </p>
        <HomePreviewDialog draft={home} theme={active} catalog={catalog} onApply={onChange} />
      </div>
      <div role="group" aria-label="Тема главной" className="grid gap-2 grid-cols-2 sm:grid-cols-4 xl:grid-cols-8">
        {HERO_THEME_IDS.map(id => (
          <Button key={id} type="button" className="px-2" aria-pressed={!auto && hero.selectedTheme === id}
            variant={!auto && hero.selectedTheme === id ? 'default' : 'outline'}
            onClick={() => onChange(selectHomeTheme(home, id))}>
            {HERO_THEME_LABELS[id]}
          </Button>
        ))}
        <Button type="button" className="px-2" aria-pressed={auto} variant={auto ? 'default' : 'outline'}
          onClick={() => onChange(prepareCalendar(home))}>По календарю</Button>
      </div>
      {auto && <details className="rounded-md border px-4 py-2">
        <summary className="cursor-pointer text-sm">Расписание · сейчас {HERO_THEME_LABELS[active]}</summary>
        <div className="my-4 grid gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            {HERO_SEASON_IDS.map(id => (
              <PeriodRow key={id} id={id} period={seasons[id]} ready={isHeroThemeReady(hero, id)}
                change={period => onChange({ ...withScene(id, period), seasons: { ...seasons, [id]: period } })} />
            ))}
          </div>
          <div className="space-y-3">
            {HERO_HOLIDAY_IDS.map(id => (
              <PeriodRow key={id} id={id} period={hero.holidays[id]} ready={hero.holidaysEnabled && isHeroThemeReady(hero, id)}
                change={period => {
                  const other = id === 'christmas' ? 'halloween' : 'christmas';
                  const keep = hero.holidaysEnabled && hero.holidays[other].enabled;
                  onChange({
                    ...withScene(id, period), holidaysEnabled: period.enabled || keep,
                    holidays: { ...hero.holidays, [id]: period, [other]: { ...hero.holidays[other], enabled: keep } },
                  });
                }} />
            ))}
            <p className="text-xs text-muted-foreground">Даты включительно по Праге. Праздники имеют приоритет. Вне периодов действует базовая тема.</p>
          </div>
        </div>
      </details>}
      {conflict && <p role="alert" className="text-sm text-destructive">Пересекаются периоды тем {conflict}. Исправьте даты в расписании.</p>}
      {saved.previousHome && <button type="button" className="text-xs underline text-muted-foreground"
        onClick={() => { if (saved.previousHome) onRestore(restoreHomeDraft(saved.previousHome, saved.heroSettings)); }}>
        Вернуть предыдущую версию главной
      </button>}
    </section>
  );
}
