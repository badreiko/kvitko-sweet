import { useFulfillment } from '@/context/FulfillmentContext';
import { Link } from 'react-router-dom';
import { Fragment, useMemo, type ReactNode } from 'react';
import Layout from '@/components/layout/Layout';
import { useSiteTheme } from '@/context/SiteThemeContext';
import { optimizedHomePage } from '@/lib/optimizedPreview';
import { useHomeData } from '@/hooks/useHomeData';
import { normalizeHomePage, deliveryLabel, type HomeBlock } from '@/lib/homePage';
import { HomeHero, HomeClosing } from '@/components/home/HomeHero';
import { presentationCount } from '@/lib/heroTheme';
import { HomeBenefits } from '@/components/home/HomeBenefits';
import { HomeProducts } from '@/components/home/HomeProducts';
import { HomeCategories } from '@/components/home/HomeCategories';
import { HomeDelivery } from '@/components/home/HomeDelivery';
import { HomeBlog } from '@/components/home/HomeBlog';
import { HomeReviews } from '@/components/home/HomeReviews';
import { OccasionNav } from '@/components/OccasionNav';
import { BouquetAtelier } from '@/components/home/BouquetAtelier';

export default function Home() {
  const { label } = useFulfillment();
  const { settings, cachedHomePage, hero, presentation, previewDisplay } = useSiteTheme();
  const hasLayout = Boolean(settings || cachedHomePage);
  const optimized = presentation?.optimized;
  const count = presentationCount(presentation);
  const photo = settings?.sectionImages?.deliverySection?.[0];
  const page = useMemo(() => {
    const base = settings ? normalizeHomePage(settings.homePage) : normalizeHomePage(cachedHomePage);
    return optimized ? optimizedHomePage(base, settings?.deliveryEnabled, photo, count) : base;
  }, [settings, cachedHomePage, optimized, photo, count]);
  const { categories, reviews, posts, zones, loadingProducts, featured, occasions, destinations,
    loadingFlowers, flowers, visible, loading } = useHomeData(page, false,
      presentation?.optimized ? { themeId: hero.themeId, pins: presentation.pins } : undefined);
  const target = hero.content.primaryTarget;
  const primaryUrl = optimized && !target && visible.includes('products')
    ? '#season-picks' : destinations.get(target ?? '') ?? '/catalog';
  const delivery = zones.length ? deliveryLabel(zones) : label;
  const compact = (key: HomeBlock) => page.compact.includes(key);
  const blocks: Record<HomeBlock, ReactNode> = {
    hero: <HomeHero primaryUrl={primaryUrl} delivery={delivery} testimonials={reviews} />,
    benefits: <HomeBenefits items={page.benefits} delivery={delivery} compact={compact('benefits')} />,
    products: <HomeProducts featuredProducts={featured} loadingProducts={loadingProducts} delivery={delivery} compact={compact('products')} />,
    occasions: <OccasionNav available={occasions} compact={compact('occasions')} />,
    delivery: <HomeDelivery zones={zones} images={settings?.sectionImages?.deliverySection ?? []}
      fallback={featured[0]?.imageUrl} cutoff={page.cutoff} compact={compact('delivery')} />,
    atelier: <BouquetAtelier flowers={flowers} loading={loadingFlowers} compact={compact('atelier')} images={settings?.sectionImages?.customBouquet ?? []} />,
    categories: <HomeCategories categories={categories} />,
    reviews: <HomeReviews testimonials={reviews} compact={compact('reviews')} />,
    blog: <HomeBlog recentPosts={posts} />,
    closing: <HomeClosing primaryUrl={primaryUrl} />,
  };

  return (
    <Layout>
      {hasLayout && page.hidden.includes('hero') && <h1 className="sr-only">{settings?.siteName || 'Kvitko Sweet'}</h1>}
      {hasLayout ? page.order.map(key => {
        const pending = (key === 'products' && loadingProducts) || (key === 'atelier' && loadingFlowers);
        if (!visible.includes(key) && !(pending && !page.hidden.includes(key))) return null;
        if (previewDisplay || presentation) return (
          <div className="contents" data-preview-block={key} key={key}>{blocks[key]}</div>
        );
        return <Fragment key={key}>{blocks[key]}</Fragment>;
      }) : (
        <div aria-busy="true" className="min-h-[560px] md:min-h-[min(760px,82vh)] py-10 md:py-16">
          <div className="container-custom">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-12 items-center">
              <div className="space-y-4 md:space-y-6">
                <div className="h-4 w-36 rounded-full bg-muted/60 animate-pulse" />
                <div className="h-12 w-3/4 rounded-2xl bg-muted/60 animate-pulse" />
                <div className="h-5 w-full max-w-md rounded-xl bg-muted/50 animate-pulse" />
                <div className="h-12 w-48 rounded-full bg-muted/60 animate-pulse" />
              </div>
              <div className="aspect-[4/5] max-h-[520px] w-full rounded-3xl bg-muted/50 animate-pulse" />
            </div>
          </div>
        </div>
      )}
      {settings && !loading && !visible.length && (
        <div className="container-custom py-16 text-center">
          <Link className="inline-block rounded-full bg-primary text-primary-foreground px-6 py-3" to="/catalog">Prohlédnout katalog</Link>
        </div>
      )}
    </Layout>
  );
}
