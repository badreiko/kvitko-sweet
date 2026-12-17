import { useSiteTheme } from '@/context/SiteThemeContext';
import { useFulfillment } from '@/context/FulfillmentContext';
import { useState, useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ShopIcon } from '@/components/ShopIcon';
import { ChevronDown, Facebook, Instagram, Loader2 } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import Logo from "./Logo";
import { defaultSettings } from "@/firebase/services/settingsService";
import { toast } from "sonner";

function FooterGroup({ title, children }: { title: string; children: ReactNode }) {
  const { presentation, mobile } = useSiteTheme();
  if (presentation?.optimized && mobile) {
    return (
      <details className="group border-t">
        <summary className="flex items-center justify-between py-3 font-serif font-bold text-lg">
          {title}<ChevronDown className="size-4 group-open:rotate-180" />
        </summary>
        <div className="pb-4">{children}</div>
      </details>
    );
  }
  return (
    <div className="lg:col-span-1">
      <h3 className="text-lg font-serif font-bold mb-5">{title}</h3>
      {children}
    </div>
  );
}

const Footer = () => {
  const { label: fulfillmentLabel, rows, address } = useFulfillment();
  const settings = useSiteTheme().settings ?? defaultSettings;
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [companyFax, setCompanyFax] = useState("");
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const handledNewsletterRef = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const status = params.get("newsletter");
    if (!status) {
      handledNewsletterRef.current = null;
      return;
    }
    const key = `${location.pathname}${location.search}`;
    if (handledNewsletterRef.current === key) return;
    handledNewsletterRef.current = key;

    if (status === "confirmed") {
      toast.success("Odběr novinek byl potvrzen. Děkujeme!");
    } else if (status === "expired") {
      toast.error("Platnost odkazu vypršela. Přihlaste se prosím k odběru znovu.");
    } else if (status === "invalid") {
      toast.error("Odkaz pro potvrzení není platný.");
    } else if (status === "error") {
      toast.error("Potvrzení se nepodařilo dokončit. Zkuste to prosím později.");
    }

    params.delete("newsletter");
    const nextSearch = params.toString();
    navigate(
      {
        pathname: location.pathname,
        search: nextSearch ? `?${nextSearch}` : "",
        hash: location.hash,
      },
      { replace: true }
    );
  }, [location.pathname, location.search, location.hash, navigate]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterSubmitting) return;
    const email = newsletterEmail.trim();
    if (!email || !email.includes("@")) {
      toast.error("Zadejte platný e-mail.");
      return;
    }
    setNewsletterSubmitting(true);
    try {
      const res = await fetch("/.netlify/functions/newsletter-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, company_fax: companyFax }),
      });
      const data: { error?: string } = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(typeof data?.error === "string" ? data.error : "Nepodařilo se přihlásit k odběru. Zkuste to prosím znovu.");
        return;
      }
      toast.success("Zkontrolujte svůj e-mail a potvrďte odběr.");
      setNewsletterEmail("");
      setCompanyFax("");
    } catch (err) {
      console.error("Newsletter signup failed:", err);
      toast.error("Nepodařilo se přihlásit k odběru. Zkuste to prosím znovu.");
    } finally {
      setNewsletterSubmitting(false);
    }
  };


  return (
    <footer className="shop-footer bg-muted/50 border-t border-border/50 pt-16 pb-6 relative overflow-hidden">
      {/* Скрытый заголовок секции — нужен для корректной иерархии h1→h2→h3
          и accessibility (Lighthouse heading-order). */}
      <h2 className="sr-only">Informace v patičce</h2>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-px bg-gradient-to-r from-transparent via-border to-transparent" />
      <div className="container-custom relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* About */}
          <div className="lg:col-span-1">
            <Logo className="mb-4" />
            <p className="text-muted-foreground mb-4">
              Květinové studio s ukrajinským nádechem. Nabízíme čerstvé květiny,
              originální kytice a dekorace pro každou příležitost.
            </p>
            <div className="flex gap-3 mt-2">
              {settings.facebookUrl && (
                <a href={settings.facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook"
                  className="w-10 h-10 rounded-full border border-border/50 bg-background flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/50 transition-all duration-200">
                  <Facebook className="h-4 w-4" />
                </a>
              )}
              {settings.instagramUrl && (
                <a href={settings.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram"
                  className="w-10 h-10 rounded-full border border-border/50 bg-background flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/50 transition-all duration-200">
                  <Instagram className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>

          {/* Quick Links */}
          <FooterGroup title="Rychlé odkazy">
            <ul className="space-y-2">
              <li>
                <Link to="/catalog" className="text-muted-foreground hover:text-foreground transition-colors">
                  Katalog
                </Link>
              </li>
              <li>
                <Link to="/custom-bouquet" className="text-muted-foreground hover:text-foreground transition-colors">
                  Vlastní kytice
                </Link>
              </li>
              <li>
                <Link to="/delivery" className="text-muted-foreground hover:text-foreground transition-colors">
                  {fulfillmentLabel}
                </Link>
              </li>
              <li>
                <Link to="/blog" className="text-muted-foreground hover:text-foreground transition-colors">
                  Blog
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-muted-foreground hover:text-foreground transition-colors">
                  Kontakt
                </Link>
              </li>
            </ul>
          </FooterGroup>

          {/* Contact */}
          <div className="shop-contacts lg:col-span-1">
            <h3 className="text-lg font-serif font-bold mb-5">Kontakt</h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <ShopIcon name="address" className="size-6 mt-0.5" />
                <span className="text-muted-foreground">
                  {address || "Adresa není nastavena"}
                </span>
              </li>
              {settings.contactPhone?.trim() && <li className="flex items-center gap-3">
                <ShopIcon name="phone" className="size-6" />
                <a href={`tel:${settings.contactPhone}`} className="text-muted-foreground hover:text-foreground transition-colors">
                  {settings.contactPhone || "Telefon není nastaven"}
                </a>
              </li>}
              {settings.contactEmail?.trim() && <li className="flex items-center gap-3">
                <ShopIcon name="email" className="size-6" />
                <a href={`mailto:${settings.contactEmail}`} className="text-muted-foreground hover:text-foreground transition-colors">
                  {settings.contactEmail || "Email není nastaven"}
                </a>
              </li>}
            </ul>
            <div className="mt-4">
              <h4 className="font-medium mb-2">Otevírací doba</h4>
              {rows.map(({ short, hours }) => <p key={short} className="text-muted-foreground">{short}: {hours}</p>)}
            </div>
          </div>

          {/* Billing Info */}
          <FooterGroup title="Fakturační údaje">
            <div className="space-y-2 text-muted-foreground text-sm">
              {settings.companyIco && <p>IČO: {settings.companyIco}</p>}
              {settings.companyDic && <p>DIČ: {settings.companyDic}</p>}
              {settings.companyRegistry && <p className="leading-relaxed mt-2">{settings.companyRegistry}</p>}
            </div>
          </FooterGroup>

          {/* Newsletter */}
          <FooterGroup title="Odběr novinek">
            <p className="text-muted-foreground mb-4 leading-relaxed">
              Přihlaste se k odběru novinek a jako první se dozvíte o nových kyticích a sezónních kolekcích.
            </p>
            <form onSubmit={handleNewsletterSubmit} className="flex gap-2">
              <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden opacity-0">
                <input name="company_fax" value={companyFax} onChange={(e) => setCompanyFax(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" />
              </div>
              <Input
                aria-label="E-mail pro odběr novinek"
                placeholder="Váš e-mail"
                type="email"
                maxLength={254}
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                disabled={newsletterSubmitting}
                className="rounded-xl border-border/50 bg-background focus-visible:ring-primary/20"
              />
              <Button
                type="submit"
                disabled={newsletterSubmitting}
                className="rounded-full shrink-0 px-4"
              >
                {newsletterSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Odebírat"
                )}
              </Button>
            </form>
          </FooterGroup>
        </div>

        <Separator className="my-6" />

        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} {settings.siteName || "Kvitko Sweet"}. Všechna práva vyhrazena.
          </p>
          <div className="flex gap-4 text-sm">
            <Link to="/terms" className="text-muted-foreground hover:text-foreground transition-colors">
              Obchodní podmínky
            </Link>
            <Link to="/privacy" className="text-muted-foreground hover:text-foreground transition-colors">
              Ochrana soukromí
            </Link>
            <Link to="/cookies" className="text-muted-foreground hover:text-foreground transition-colors">
              Cookies
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
