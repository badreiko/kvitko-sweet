import type { SiteSettings } from '@/firebase/services/settingsService';

export interface MaintenanceInput {
  settings: Pick<SiteSettings, 'enableMaintenance'> | null | undefined;
  isFallback?: boolean;
  settingsError?: boolean;
  isAdmin: boolean;
  authLoading: boolean;
  pathname: string;
  isPreview: boolean;
}

export type MaintenanceMode = 'show-site' | 'show-maintenance' | 'wait';

export interface MaintenanceDecision {
  mode: MaintenanceMode;
  showAdminNotice: boolean;
}

const BYPASS_PATHS = new Set(['/login', '/reset-password', '/verify-email']);

export function isMaintenanceBypassPath(pathname: string): boolean {
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return BYPASS_PATHS.has(normalized) || normalized === '/admin' || normalized.startsWith('/admin/');
}

/**
 * Pure gating decision for storefront maintenance mode.
 * Only an explicit successful read of `enableMaintenance === true` closes the storefront.
 */
export function getMaintenanceDecision(input: MaintenanceInput): MaintenanceDecision {
  const maintenanceActive = Boolean(
    !input.settingsError &&
    !input.isFallback &&
    input.settings?.enableMaintenance === true,
  );

  if (!maintenanceActive || input.isPreview || isMaintenanceBypassPath(input.pathname)) {
    return { mode: 'show-site', showAdminNotice: false };
  }

  if (input.authLoading) {
    return { mode: 'wait', showAdminNotice: false };
  }

  if (input.isAdmin) {
    return { mode: 'show-site', showAdminNotice: true };
  }

  return { mode: 'show-maintenance', showAdminNotice: false };
}
