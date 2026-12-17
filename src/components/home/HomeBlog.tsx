import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from '@/components/ui/badge';
import { SmartImage } from '@/components/SmartImage';
import MagneticButton from '@/components/MagneticButton';
import type { BlogPost } from '@/firebase/services/blogService';

export function HomeBlog({ recentPosts }: { recentPosts: BlogPost[] }) {
  if (!recentPosts.length) return null;
  if (recentPosts.length === 1) {
    const post = recentPosts[0];
    return (
      <section className="py-10 bg-muted/30">
        <div className="container-custom">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 className="font-serif text-3xl font-bold">Rozkvetlé <span className="italic text-primary">příběhy</span></h2>
            <Link className="shrink-0 text-sm underline" to="/blog">Všechny články</Link>
          </div>
          <Link to={`/blog/${post.id}`} className="grid md:grid-cols-2 rounded-[32px] bg-background shadow-sm overflow-hidden">
            <img className="object-cover w-full h-48 md:h-64" src={post.imageUrl} alt={post.title} loading="lazy" />
            <div className="p-6 md:p-10 self-center">
              <h3 className="text-2xl font-serif font-bold mb-3">{post.title}</h3>
              <p className="line-clamp-3 text-muted-foreground">{post.excerpt}</p>
              <span className="mt-4 inline-flex items-center gap-2 text-primary">Čtěte více <ArrowRight className="size-4" /></span>
            </div>
          </Link>
        </div>
      </section>
    );
  }
  return (
    <section className="py-24 bg-muted/30">
      <div className="container-custom">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12">
          <div className="max-w-2xl">
            <Badge className="bg-primary/10 text-primary border-none mb-4 px-4 py-1.5 text-sm">Průvodce květinami</Badge>
            <h2 className="text-4xl md:text-5xl font-serif font-bold tracking-tight mb-4">
              Rozkvetlé <span className="text-primary italic">příběhy</span>
            </h2>
            <p className="text-lg text-muted-foreground">
              Inspirace, rady a triky pro milovníky květin. Objevte fascinující svět floristiky v našem online magazínu.
            </p>
          </div>
          <MagneticButton>
            <Button variant="outline" className="mt-6 md:mt-0 rounded-full bg-transparent border-border/60 hover:bg-white hover:text-primary transition-all px-6 h-12" asChild>
              <Link to="/blog">
                Všechny články
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </MagneticButton>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-4">
          {/* Главная новость (крупно слева) */}
          {recentPosts[0] && (
            <div className="lg:col-span-8 group">
              <Link to={`/blog/${recentPosts[0].id}`} className="block h-full relative overflow-hidden rounded-[32px]">
                {/* Изображение с эффектом параллакса и зума */}
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors duration-700 z-10 pointer-events-none"></div>
                <SmartImage
                  src={recentPosts[0].imageUrl}
                  alt={recentPosts[0].title}
                  portraitAspect="4 / 5"
                  landscapeAspect="16 / 9"
                  squareAspect="1 / 1"
                  initialOrientation={recentPosts[0].imageOrientation}
                  focalPoint={recentPosts[0].imageFocalPoint}
                  contentBg="bg-muted/30"
                  wrapperClassName="w-full"
                  className="transform group-hover:scale-105 transition-transform duration-1000 ease-in-out"
                />

                {/* Текстовый блок поверх картинки (снизу) */}
                <div className="absolute bottom-0 left-0 right-0 p-8 md:p-12 z-20 flex flex-col justify-end bg-gradient-to-t from-black/90 via-black/50 to-transparent transform translate-y-2 group-hover:translate-y-0 transition-transform duration-500">
                  <div className="flex gap-2 mb-4">
                    {recentPosts[0].tags?.slice(0, 2).map((tag) => (
                      <Badge key={tag} className="bg-white/20 backdrop-blur-md text-white hover:bg-white/30 border-none px-3 py-1">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                  <h3 className="text-3xl md:text-4xl font-serif font-bold text-white mb-4 leading-tight group-hover:text-primary-foreground transition-colors">
                    {recentPosts[0].title}
                  </h3>
                  <p className="text-white/80 line-clamp-2 md:text-lg mb-6 max-w-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700 delay-100">
                    {recentPosts[0].excerpt}
                  </p>

                  <div className="flex items-center justify-between text-white/70">
                    <span className="text-sm font-medium tracking-wider uppercase">čtěte více</span>
                    <div className="w-10 h-10 rounded-full border border-white/30 flex items-center justify-center group-hover:bg-white group-hover:text-black transition-all duration-300">
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          )}

          {/* Остальные новости (колонкой справа) */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            {recentPosts.slice(1, 3).map((post) => (
              <Link key={post.id} to={`/blog/${post.id}`} className="group relative bg-white rounded-[32px] overflow-hidden shadow-sm hover:shadow-xl transition-all duration-500 flex-1 flex flex-col">
                <div className="aspect-[4/3] overflow-hidden relative">
                  <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-colors duration-500 z-10 pointer-events-none"></div>
                  <SmartImage
                    src={post.imageUrl}
                    alt={post.title}
                    fillParent
                    initialOrientation={post.imageOrientation}
                    focalPoint={post.imageFocalPoint}
                    contentBg="bg-muted/30"
                    wrapperClassName="absolute inset-0"
                    className="transform scale-100 group-hover:scale-110 transition-transform duration-1000 ease-out"
                  />
                </div>

                <div className="p-6 md:p-8 flex-1 flex flex-col">
                  <div className="flex gap-2 mb-3">
                    {post.tags?.slice(0, 1).map((tag) => (
                      <span key={tag} className="text-xs font-semibold text-primary uppercase tracking-wider">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <h3 className="text-xl font-bold mb-3 leading-snug group-hover:text-primary transition-colors">
                    {post.title}
                  </h3>
                  <p className="text-muted-foreground text-sm line-clamp-2 mb-auto flex-1">
                    {post.excerpt}
                  </p>

                  <div className="flex items-center justify-between mt-6 pt-6 border-t border-border">
                    <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors flex items-center gap-2">
                      Přečíst článek
                      <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
