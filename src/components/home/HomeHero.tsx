import { useFulfillment } from '@/context/FulfillmentContext';
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { SpringBouquet } from '@/assets';
import { useSiteTheme } from '@/context/SiteThemeContext';
import { closingLines, heroRatio, heroSceneOf } from '@/lib/heroTheme';
import { HERO_SCENES } from '@/lib/heroScenes';
import { sceneAssetUrl } from '@/lib/heroScenes/assets';
import { HeroArt } from '@/components/HeroArt';
import { HeroSceneSection } from './HeroSceneSection';
import { RatingStrip } from '@/components/RatingStrip';
import type { Testimonial } from '@/firebase/services/testimonialService';
import MagneticButton from '@/components/MagneticButton';

export function HomeHero({ primaryUrl, delivery, testimonials }: {
  primaryUrl: string;
  delivery: string;
  testimonials: Testimonial[];
}) {
  const { hero, ready: heroReady } = useSiteTheme();
  const { delivery: hasDelivery } = useFulfillment();
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const y = useTransform(scrollYProgress, [0, 1], ["0%", "30%"]);
  const opacity = useTransform(scrollYProgress, [0, 1], [1, 0]);
  const { themeId: heroThemeId, content } = hero;
  const heroContent = hasDelivery ? content : {
    ...content,
    highlight: content.highlight === 'u vás do večera.' ? 'vázané v Nuslích.' : content.highlight,
    description: content.description.replace('Doručujeme po Praze a okolí.', 'Navštivte naši prodejnu v Nuslích.'),
  };
  const heroDesktopImage = heroContent.desktopImage || SpringBouquet;
  // Тема со сценой из слоёв (например, Хэллоуин) вместо одной картинки.
  const heroScene = heroSceneOf(heroContent);
  if (heroScene) {
    return <HeroSceneSection ref={heroRef} themeId={heroThemeId} content={heroContent} scene={heroScene} ready={heroReady} primaryUrl={primaryUrl} />;
  }
  return (
    <section
      ref={heroRef}
      data-theme-palette={heroThemeId}
      className={`hero-theme relative overflow-hidden min-h-[560px] md:min-h-[min(760px,82vh)] flex items-stretch md:items-center py-10 md:py-16 ${heroThemeId === 'default' ? 'mesh-gradient' : ''}`}
    >
      {/* До первого ответа Firestore (и без кэша) прячем содержимое,
          иначе посетитель на долю секунды видит базовую тему. */}
      <div className={`container-custom transition-opacity duration-300 ${heroReady ? 'opacity-100' : 'opacity-0'}`}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7 }}
            className="space-y-4 md:space-y-6 flex flex-col pt-0 md:pt-4"
          >
            <p className="hero-eyebrow">{heroContent.eyebrow}</p>
            {/* Конкретное обещание вместо общего «pro každou příležitost».
                Клиенту сразу видно, что этот флорист доставляет быстро. */}
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-tight mt-0">
              {heroContent.title}
              <span className="block font-serif italic font-normal" style={{ color: 'var(--theme-accent)' }}>{heroContent.highlight}</span>
            </h1>
            <p className="text-base md:text-lg text-muted-foreground">
              {heroContent.description}
            </p>
            {/* Social-proof strip: рейтинг + количество отзывов + скорость.
                RatingStrip сам скрывается, если отзывов <3 — не будет
                фейкового «5.0 (1)». Размер согласован с описанием hero
                (text-sm md:text-base) — одна ступень ниже, но всё ещё
                «первый экран» типографика. */}
            <div className="flex flex-wrap items-center gap-3 md:gap-5 text-sm md:text-base">
              <RatingStrip testimonials={testimonials} variant="compact" />
              {testimonials.length >= 3 && <span className="text-muted-foreground/40">·</span>}
              <span className="text-muted-foreground">
                {delivery}
              </span>
              <span className="text-muted-foreground/40">·</span>
              <span className="text-muted-foreground">{hasDelivery ? 'Praha & okolí' : 'Praha 4 · Nusle'}</span>
            </div>
            {/* Один primary CTA + мелкая inline-ссылка вместо двух равных
                кнопок. Раньше «Katalog» и «Vlastní kytice» конкурировали
                за внимание — пользователь тратил решение, куда кликнуть.
                Теперь ясная иерархия: сначала каталог (основной путь), а
                vlastní kytice — вспомогательный вариант. */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2 md:pt-4">
              <MagneticButton className="w-full sm:w-auto">
                <Button size="lg" className="rounded-full px-8 shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all w-full sm:w-auto h-12 md:h-11" asChild>
                  <Link to={primaryUrl} reloadDocument={primaryUrl.startsWith('#')}>
                    {heroContent.primaryLabel}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </MagneticButton>
              {heroContent.secondaryLabel?.trim() && <Link
                to="/custom-bouquet"
                className="text-sm text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1 underline underline-offset-4 decoration-primary/30 hover:decoration-primary"
              >
                {heroContent.secondaryLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>}
            </div>
          </motion.div>
          <motion.div
            style={{ y, opacity }}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.2, ease: "easeOut" }}
            className="relative"
          >
            {/* Внешний div держит float-анимацию (CSS keyframes, transform),
                внутренний (HeroArt) — наклон за курсором. Разнесены, чтобы
                анимации transform не конкурировали на одном элементе. */}
            <div className="relative z-10 animate-float-hero">
              <HeroArt
                desktopImage={heroDesktopImage}
                alt={heroContent.imageAlt}
                fit={heroContent.imageFit}
                decorations={heroContent.decorations}
                signatureKicker={heroContent.signatureKicker}
                signatureTitle={heroContent.signatureTitle}
                ratio={heroRatio(heroContent)}
                pending={!heroReady}
              />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export function HomeClosing({ primaryUrl }: { primaryUrl: string }) {
  const { hero } = useSiteTheme();
  const { themeId: heroThemeId, content: heroContent } = hero;
  const heroDesktopImage = heroContent.desktopImage || SpringBouquet;
  // Тема со сценой из слоёв (например, Хэллоуин) вместо одной картинки.
  const heroScene = heroSceneOf(heroContent);
  // Акцент финальной секции: букет темы или слой сцены (тыква).
  const closingAccent = heroScene
    ? sceneAssetUrl(HERO_SCENES[heroScene].accent)
    : heroContent.imageFit === 'contain' && heroContent.decorations ? heroDesktopImage : undefined;
  return (
    <section className="season-band relative overflow-hidden py-16 md:py-24">
      <div className="absolute -top-24 left-[10%] h-[420px] w-[420px] rounded-full blur-[110px] pointer-events-none" style={{ background: 'color-mix(in srgb, var(--theme-warm) 55%, transparent)' }} aria-hidden="true" />
      <div className="absolute -bottom-32 right-[8%] h-[460px] w-[460px] rounded-full blur-[120px] pointer-events-none" style={{ background: 'color-mix(in srgb, var(--theme-blush) 80%, transparent)' }} aria-hidden="true" />
      {/* Арка, как вокруг букета в Hero */}
      <div className="absolute left-1/2 top-8 bottom-0 w-[min(620px,86vw)] -translate-x-1/2 rounded-t-full border border-b-0 pointer-events-none" style={{ borderColor: 'color-mix(in srgb, var(--theme-clay) 20%, transparent)' }} aria-hidden="true" />

      {/* Букет темы — небольшой акцент справа (только прозрачные букеты) */}
      {closingAccent && (
        <img
          src={closingAccent}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="hidden lg:block absolute right-[4%] bottom-[-6%] w-[230px] rotate-[8deg] drop-shadow-[0_18px_16px_rgba(80,50,20,0.18)] pointer-events-none select-none"
        />
      )}

      <div className="container-custom relative z-10 text-center">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-15%" }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          className="flex flex-col items-center"
        >
          <p className="season-eyebrow mb-6">
            {heroThemeId === 'default' ? 'Pojďme to uskutečnit' : heroContent.eyebrow}
          </p>

          <h2 className="font-serif font-bold text-foreground text-5xl sm:text-6xl md:text-7xl lg:text-8xl leading-[0.95] tracking-tight mb-10">
            {closingLines(heroContent.closingLine).map((line, index) => (
              <span
                key={`${line}-${index}`}
                className={`block ${index === 1 ? 'font-normal italic text-season-accent' : ''}`}
              >
                {line}
              </span>
            ))}
          </h2>

          <div className="flex w-full flex-col sm:w-auto sm:flex-row gap-3 sm:gap-5 justify-center items-stretch sm:items-center">
            <MagneticButton>
              <Button size="lg" className="h-14 w-full sm:w-auto px-9 rounded-full text-base shadow-lg" asChild>
                <Link to={primaryUrl} reloadDocument={primaryUrl.startsWith('#')}>
                  {heroThemeId === 'default' ? 'Prohlédnout katalog' : heroContent.primaryLabel}
                  <ArrowRight className="ml-3 h-5 w-5" />
                </Link>
              </Button>
            </MagneticButton>
            <MagneticButton>
              <Button size="lg" variant="outline" className="h-14 w-full sm:w-auto px-9 rounded-full text-base border-season-line bg-background/60 hover:bg-background hover:text-season-accent" asChild>
                <Link to="/contact">Kontaktujte nás</Link>
              </Button>
            </MagneticButton>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
