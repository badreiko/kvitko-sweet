import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from 'framer-motion';
import { ProductCarousel } from '@/components/ProductCarousel';
import { ProductCard } from '@/components/ProductCard';
import { useSiteTheme } from '@/context/SiteThemeContext';
import type { AtelierFlower } from '@/lib/bouquetAtelier';
import { PreviewPicks } from './PreviewPicks';
import type { Product } from '@/firebase/services/productService';

export function HomeProducts({ featuredProducts, loadingProducts, delivery, compact, suggestion }: {
  suggestion?: AtelierFlower[];
  featuredProducts: Product[];
  loadingProducts: boolean;
  delivery: string;
  compact: boolean;
}) {
  const seasonal = useSiteTheme().presentation?.optimized;
  if (!loadingProducts && !featuredProducts.length) return null;
  return (
    <section id={seasonal ? 'season-picks' : undefined} className={compact ? "py-8 season-band-soft" : "py-16 season-band-soft"}>
      <div className="container-custom">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 gap-4">
          <div>
            {/* Бейдж-приманка: свежесть + скорость доставки. Показывается
                первым делом, чтобы посетитель сразу видел USP до продукта. */}
            {!compact && <p className="season-eyebrow mb-4">Čerstvé dnes · {delivery}</p>}
            <h2 className="text-3xl md:text-4xl font-serif font-bold mb-3 tracking-tight">
              {seasonal ? <>Výběr <span className="text-season-accent italic">pro vás</span></>
                : <>Naše oblíbené <span className="text-season-accent italic">produkty</span></>}
            </h2>
            {!compact && <p className="text-muted-foreground max-w-2xl">
              Objevte naše nejpopulárnější kytice a rostliny, které si zamilovali naši zákazníci.
            </p>}
          </div>
          <Button variant="outline" className="hidden md:inline-flex rounded-full px-6 border-border/50" asChild>
            <Link to="/catalog">
              Zobrazit vše
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6 }}
        >
          {loadingProducts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-background rounded-lg shadow-sm overflow-hidden animate-pulse">
                  <div className="bg-muted aspect-[4/5]"></div>
                  <div className="p-4">
                    <div className="bg-muted h-4 rounded mb-2"></div>
                    <div className="bg-muted h-4 rounded w-3/4"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {seasonal ? <PreviewPicks products={featuredProducts} flowers={suggestion} /> : <>
              <div className="hidden md:block">
                <ProductCarousel products={featuredProducts} />
              </div>
              <div className="md:hidden grid grid-cols-2 gap-3">
                {featuredProducts.slice(0, 4).map(product => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              </>}
              <div className="md:hidden mt-6 text-center">
                <Button variant="outline" className="rounded-full px-8 w-full border-primary/20 hover:bg-primary/5" asChild>
                  <Link to="/catalog">
                    Zobrazit všechny produkty
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </section>
  );
}
