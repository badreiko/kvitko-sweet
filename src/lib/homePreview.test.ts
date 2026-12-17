import { describe, expect, it } from 'vitest';
import { homeDraft } from './homeDraft';
import {
  christmasPreview,
  halloweenPreview,
  prepareTheme,
  springPreview,
  winterPreview,
} from './homePreview';
import { heroSceneOf, resolveHeroTheme } from './heroTheme';

const makeDraft = () => ({
  ...homeDraft({}),
  address: 'Praha',
  deliveryEnabled: false,
  sectionImages: {},
  openingHours: { weekdays: '09–18', saturday: '10–14', sunday: 'Zavřeno' },
});

describe('homePreview presets and saved theme preservation', () => {
  it('preserves saved non-empty texts and only fills missing values when no presentation exists', () => {
    const draft = makeDraft();
    draft.heroSettings.themes.winter = {
      title: 'Vlastní zima',
      eyebrow: '   ',
      secondaryLabel: 'Sestavit vlastní',
    };

    const preview = winterPreview(draft);
    const winter = preview.heroSettings?.themes.winter;
    expect(winter?.title).toBe('Vlastní zima');
    expect(winter?.secondaryLabel).toBe('Sestavit vlastní');
    expect(winter?.eyebrow).toBe('Zimní kolekce · Kvitko Sweet');
    expect(winter?.highlight).toBe('V každém květu.');
    expect(heroSceneOf(winter ?? {})).toBe('winter-box');

    const prepared = prepareTheme(draft, 'winter');
    expect(prepared.themes.winter?.title).toBe('Vlastní zima');
    expect(prepared.themes.winter?.secondaryLabel).toBe('Sestavit vlastní');
    expect(prepared.themes.winter?.eyebrow).toBe('Zimní kolekce · Kvitko Sweet');
    expect(prepared.presentations?.winter).toBeDefined();
  });

  it('preserves saved non-empty Halloween and Christmas texts in prepareTheme', () => {
    const draft = makeDraft();
    draft.heroSettings.themes.halloween = {
      eyebrow: 'Můj Halloween',
      description: 'Vlastní popis halloweenu.',
      secondaryLabel: 'Vlastní kytice',
    };
    draft.heroSettings.themes.christmas = {
      title: 'Moje Vánoce',
      artMode: 'image',
    };

    const preparedHw = prepareTheme(draft, 'halloween');
    expect(preparedHw.themes.halloween).toMatchObject({
      eyebrow: 'Můj Halloween',
      description: 'Vlastní popis halloweenu.',
      secondaryLabel: 'Vlastní kytice',
      artMode: 'scene',
      scene: 'witch-hat',
    });

    const preparedXmas = prepareTheme(draft, 'christmas');
    expect(preparedXmas.themes.christmas).toMatchObject({
      title: 'Moje Vánoce',
      highlight: 'kousek kouzla.',
      artMode: 'scene',
      scene: 'christmas-box',
    });
  });

  it('preserves a saved ready image presentation without switching artMode to scene', () => {
    const draft = makeDraft();
    draft.heroSettings.themes.spring = {
      desktopImage: 'https://example.test/spring.webp',
      title: 'Jarní fotka',
    };
    draft.heroSettings.themes.halloween = {
      artMode: 'image',
      mobileImage: 'https://example.test/halloween.webp',
      title: 'Dýňová fotka',
    };

    const springHero = resolveHeroTheme(springPreview(draft).heroSettings);
    expect(springHero.themeId).toBe('spring');
    expect(heroSceneOf(springHero.content)).toBeNull();
    expect(springHero.content.desktopImage).toBe('https://example.test/spring.webp');
    expect(springHero.content.title).toBe('Jarní fotka');
    expect(springHero.content.eyebrow).toBe('Jarní kolekce · Kvitko Sweet');

    const preparedSpring = prepareTheme(draft, 'spring');
    expect(heroSceneOf(preparedSpring.themes.spring ?? {})).toBeNull();
    expect(preparedSpring.themes.spring?.desktopImage).toBe('https://example.test/spring.webp');

    const hwHero = resolveHeroTheme(halloweenPreview(draft).heroSettings);
    expect(hwHero.themeId).toBe('halloween');
    expect(heroSceneOf(hwHero.content)).toBeNull();
    expect(hwHero.content.desktopImage).toBe('https://example.test/halloween.webp');
    expect(hwHero.content.title).toBe('Dýňová fotka');
  });

  it('applies the full preset to an untouched theme', () => {
    const draft = makeDraft();
    const preview = christmasPreview(draft);
    const hero = resolveHeroTheme(preview.heroSettings);
    expect(hero.themeId).toBe('christmas');
    expect(heroSceneOf(hero.content)).toBe('christmas-box');
    expect(hero.content).toMatchObject({
      eyebrow: 'Vánoce & Silvestr · Zimní kolekce',
      title: 'Darujte',
      highlight: 'kousek kouzla.',
      description: 'Zimní květiny. Vánoční radost. Novoroční přání.',
      primaryLabel: 'Vybrat sváteční kytici',
      secondaryLabel: '',
      signatureKicker: '',
      signatureTitle: 'Květiny vázané s láskou v Praze',
    });

    const prepared = prepareTheme(draft, 'halloween');
    expect(prepared.themes.halloween).toMatchObject({
      artMode: 'scene',
      scene: 'witch-hat',
      eyebrow: 'Halloween · 31. října',
      description: 'Sametové růže, lilie a dýně v barvách podzimu.',
      secondaryLabel: '',
    });
    expect(prepared.presentations?.halloween).toEqual({
      style: 'festive',
      optimized: true,
      pins: [],
    });
  });
});
