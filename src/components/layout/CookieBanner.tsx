import { ShopIcon } from '@/components/ShopIcon';
import { useState, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { getCookieConsent, setCookieConsent, subscribeToConsent } from "@/lib/cookieConsent";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

export default function CookieBanner() {
    const [isVisible, setIsVisible] = useState(false);
    const consent = useSyncExternalStore(subscribeToConsent, getCookieConsent);
    const bannerRef = useRef<HTMLDivElement>(null);
    const shown = !consent && isVisible;

    useEffect(() => {
        if (!consent) {
            // Small delay so it slides in nicely after load
            const timer = setTimeout(() => setIsVisible(true), 1500);
            return () => clearTimeout(timer);
        }
    }, [consent]);

    useLayoutEffect(() => {
        const root = document.documentElement;
        const el = bannerRef.current;
        if (!shown || !el) {
            root.style.removeProperty("--cookie-banner-h");
            return;
        }
        const update = () => {
            root.style.setProperty("--cookie-banner-h", `${el.offsetHeight}px`);
        };
        update();
        if (typeof ResizeObserver === "undefined") {
            return () => root.style.removeProperty("--cookie-banner-h");
        }
        const observer = new ResizeObserver(update);
        observer.observe(el);
        return () => {
            observer.disconnect();
            root.style.removeProperty("--cookie-banner-h");
        };
    }, [shown]);

    const handleAccept = () => {
        setCookieConsent("accepted");
        setIsVisible(false);
    };

    const handleDecline = () => {
        setCookieConsent("declined");
        setIsVisible(false);
    };

    if (!shown) return null;

    return (
        <div ref={bannerRef} className="fixed bottom-0 left-0 right-0 z-50 p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:p-4 sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))] animate-in slide-in-from-bottom-full duration-500 ease-out pointer-events-none">
            <div className="container-custom max-w-4xl mx-auto pointer-events-auto">
                <div className="bg-background/95 backdrop-blur-xl border border-border shadow-2xl rounded-2xl p-4 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 sm:gap-6 overflow-hidden relative">

                    <button
                        onClick={handleDecline}
                        className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors p-1 rounded-full hover:bg-muted"
                        aria-label="Zavřít"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    <div className="flex-1 pr-6">
                        <h3 className="font-serif font-bold text-lg mb-2">Používáme Cookies <ShopIcon name="cookie" className="inline-block size-6 align-middle" /></h3>
                        <p className="text-muted-foreground text-xs sm:text-sm leading-relaxed">
                            Nezbytné cookies zajišťují chod webu. S vaším souhlasem používáme také cookies pro analýzu návštěvnosti a personalizaci reklam. Více v našich{" "}
                            <Link to="/cookies" className="text-primary hover:underline font-medium">Zásadách používání cookies</Link>.
                        </p>
                    </div>

                    <div className="flex flex-wrap w-full md:w-auto gap-2 shrink-0">
                        <Button
                            variant="outline"
                            className="rounded-full flex-1 sm:flex-none px-3"
                            onClick={handleDecline}
                        >
                            Odmítnout
                        </Button>
                        <Button
                            className="rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-md flex-1 sm:flex-none px-3"
                            onClick={handleAccept}
                        >
                            Souhlasím se vším
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
