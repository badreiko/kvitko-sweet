import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { motion } from 'framer-motion';
import { SpringBouquet } from '@/assets';
import type { Category } from '@/firebase/services/categoryService';
import { FramedImage } from '@/components/FramedImage';
import { BENTO_COL_CLASS, BENTO_ROW_CLASS, categoryBento } from '@/lib/categoryBento';

export function HomeCategories({ categories }: { categories: Category[] }) {
  if (!categories.length) return null;
  return (
    <section className="py-12 md:py-20 bg-background">
      <div className="container-custom">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          className="text-center mb-8 md:mb-12"
        >
          <p className="season-eyebrow mb-3">Katalog</p>
          <h2 className="text-3xl md:text-4xl font-serif font-bold mb-3 text-foreground tracking-tight">
            Naše <span className="text-season-accent italic">kategorie</span>
          </h2>
          <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
            Od každodenních kytic po svatební dekorace a dárky.
          </p>
        </motion.div>

        {/* ТЕЛЕФОН: свайп по всем категориям */}
        <div className="md:hidden flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 px-4 -mx-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map((category, idx) => (
            <Link
              key={category.id ?? idx}
              to={`/catalog/${category.slug}`}
              className="shrink-0 w-[72vw] h-[260px] snap-center rounded-3xl overflow-hidden relative group border border-season-line"
            >
              {/* Кадр (точка фокуса, масштаб) задаётся в /admin/categories */}
              <FramedImage
                src={category.imageUrl || SpringBouquet}
                alt={category.name}
                focalPoint={category.imageFocalPoint}
                zoom={category.imageZoom}
                className="absolute inset-0 bg-muted/30"
                imgClassName="transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent p-5 flex flex-col justify-end">
                <h3 className="text-white text-2xl font-serif font-bold">{category.name}</h3>
                <span className="mt-1 inline-flex items-center gap-1.5 text-sm text-white/85">
                  Prohlédnout <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* КОМПЬЮТЕР: bento без пустых ячеек */}
        <div className="hidden md:grid grid-cols-4 grid-flow-dense gap-4 lg:gap-5 auto-rows-[clamp(200px,17vw,260px)]">
          {categories.map((category, idx) => {
            const [cols, rows] = categoryBento(categories.length)[idx];
            const isLarge = rows === 2 || cols === 4;
            return (
              <motion.div
                key={category.id ?? idx}
                initial={{ opacity: 0, scale: 0.96 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: Math.min(idx, 4) * 0.08 }}
                className={`${BENTO_COL_CLASS[cols]} ${BENTO_ROW_CLASS[rows]} group relative overflow-hidden rounded-3xl border border-season-line`}
              >
                <Link to={`/catalog/${category.slug}`} className="block w-full h-full">
                  <FramedImage
                    src={category.imageUrl || SpringBouquet}
                    alt={category.name}
                    focalPoint={category.imageFocalPoint}
                    zoom={category.imageZoom}
                    className="absolute inset-0 bg-muted/30"
                    imgClassName="transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent p-6 md:p-7 flex flex-col justify-end z-10">
                    <h3 className={`text-white font-serif font-bold ${isLarge ? "text-3xl mb-2" : "text-xl"}`}>
                      {category.name}
                    </h3>
                    {isLarge && category.description && (
                      <p className="text-white/80 line-clamp-2 max-w-md">{category.description}</p>
                    )}
                    {/* Подсказка-стрелка в цвете темы появляется при наведении */}
                    <span className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-background/90 px-3 py-1 text-xs font-medium text-season-accent opacity-0 translate-y-2 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0">
                      Prohlédnout <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
