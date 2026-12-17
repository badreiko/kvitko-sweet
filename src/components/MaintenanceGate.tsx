import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mail, MapPin, Phone, Wrench } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useFulfillment } from '@/context/FulfillmentContext';
import { useSiteTheme } from '@/context/SiteThemeContext';
import { isFallbackSettings } from '@/firebase/services/settingsService';
import { isHomePreview } from '@/lib/homePreview';
import { getMaintenanceDecision } from '@/lib/maintenance';

function MaintenanceScreen({
  shopName,
  phone,
  email,
  address,
}: {
  shopName: string;
  phone?: string;
  email?: string;
  address?: string;
}) {
  useEffect(() => {
    const existing = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (existing) {
      const previous = existing.getAttribute('content');
      existing.setAttribute('content', 'noindex, nofollow');
      return () => {
        if (previous === null) existing.removeAttribute('content');
        else existing.setAttribute('content', previous);
      };
    }
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  const cleanPhone = phone?.trim();
  const cleanEmail = email?.trim();
  const cleanAddress = address?.trim();
  const hasContact = Boolean(cleanPhone || cleanEmail || cleanAddress);

  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-8 sm:p-10 text-center shadow-sm space-y-6">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Wrench className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="space-y-3">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            {shopName}
          </p>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold tracking-tight">
            Právě provádíme údržbu
          </h1>
          <p className="text-muted-foreground leading-relaxed">
            Omlouváme se za dočasnou nedostupnost našeho obchodu. Připravujeme pro vás vylepšení a brzy budeme opět zpět. Děkujeme za pochopení.
          </p>
        </div>

        {hasContact && (
          <div className="border-t border-border pt-6 space-y-3 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Potřebujete nás kontaktovat?</p>
            <div className="flex flex-col items-center gap-2">
              {cleanPhone && (
                <a
                  href={`tel:${cleanPhone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-2 text-foreground hover:text-primary transition-colors"
                >
                  <Phone className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                  <span>{cleanPhone}</span>
                </a>
              )}
              {cleanEmail && (
                <a
                  href={`mailto:${cleanEmail}`}
                  className="inline-flex items-center gap-2 text-foreground hover:text-primary transition-colors"
                >
                  <Mail className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                  <span>{cleanEmail}</span>
                </a>
              )}
              {cleanAddress && (
                <p className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                  <span>{cleanAddress}</span>
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export function MaintenanceGate({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { isAdmin, loading: authLoading } = useAuth();
  const { settings } = useSiteTheme();
  const { address: fulfillmentAddress } = useFulfillment();

  const decision = getMaintenanceDecision({
    settings,
    isFallback: settings ? isFallbackSettings(settings) : false,
    isAdmin,
    authLoading,
    pathname: location.pathname,
    isPreview: isHomePreview(),
  });

  if (decision.mode === 'wait') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center" aria-busy="true">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (decision.mode === 'show-maintenance') {
    return (
      <MaintenanceScreen
        shopName={settings?.siteName?.trim() || 'Kvitko Sweet'}
        phone={settings?.contactPhone}
        email={settings?.contactEmail}
        address={fulfillmentAddress || settings?.address}
      />
    );
  }

  return (
    <>
      {decision.showAdminNotice && (
        <div
          role="status"
          className="bg-amber-100 text-amber-950 border-b border-amber-300 px-4 py-2 text-xs sm:text-sm text-center"
        >
          <span>Режим обслуживания включён — витрина закрыта для посетителей. </span>
          <Link to="/admin/settings" className="font-medium underline underline-offset-2 hover:text-amber-800">
            Настройки
          </Link>
        </div>
      )}
      {children}
    </>
  );
}
