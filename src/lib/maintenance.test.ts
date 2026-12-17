import { describe, expect, it } from 'vitest';
import { getMaintenanceDecision, isMaintenanceBypassPath, type MaintenanceInput } from './maintenance';

const base = (patch: Partial<MaintenanceInput> = {}): MaintenanceInput => ({
  settings: { enableMaintenance: true },
  isFallback: false,
  settingsError: false,
  isAdmin: false,
  authLoading: false,
  pathname: '/',
  isPreview: false,
  ...patch,
});

describe('maintenance mode gating', () => {
  it('never blocks the site when maintenance is off, loading, missing, fallback, or errored', () => {
    expect(getMaintenanceDecision(base({ settings: { enableMaintenance: false } }))).toEqual({
      mode: 'show-site', showAdminNotice: false,
    });
    expect(getMaintenanceDecision(base({ settings: null }))).toEqual({
      mode: 'show-site', showAdminNotice: false,
    });
    expect(getMaintenanceDecision(base({ settings: undefined }))).toEqual({
      mode: 'show-site', showAdminNotice: false,
    });
    expect(getMaintenanceDecision(base({ isFallback: true }))).toEqual({
      mode: 'show-site', showAdminNotice: false,
    });
    expect(getMaintenanceDecision(base({ settingsError: true }))).toEqual({
      mode: 'show-site', showAdminNotice: false,
    });
  });

  it('blocks storefront routes for visitors when maintenance is explicitly enabled', () => {
    for (const pathname of ['/', '/catalog', '/product/ruze', '/checkout', '/cart', '/account', '/register', '/contact']) {
      expect(getMaintenanceDecision(base({ pathname }))).toEqual({
        mode: 'show-maintenance', showAdminNotice: false,
      });
    }
  });

  it('waits while auth is loading so signed-in admins do not see a maintenance flash', () => {
    expect(getMaintenanceDecision(base({ authLoading: true, isAdmin: false }))).toEqual({
      mode: 'wait', showAdminNotice: false,
    });
    expect(getMaintenanceDecision(base({ authLoading: true, isAdmin: true }))).toEqual({
      mode: 'wait', showAdminNotice: false,
    });
  });

  it('allows signed-in admins to use the storefront with an admin notice', () => {
    expect(getMaintenanceDecision(base({ isAdmin: true, pathname: '/catalog' }))).toEqual({
      mode: 'show-site', showAdminNotice: true,
    });
  });

  it('keeps auth and admin routes reachable even during maintenance', () => {
    for (const pathname of ['/login', '/login/', '/reset-password', '/verify-email', '/admin', '/admin/', '/admin/settings', '/admin/orders']) {
      expect(isMaintenanceBypassPath(pathname)).toBe(true);
      expect(getMaintenanceDecision(base({ pathname }))).toEqual({
        mode: 'show-site', showAdminNotice: false,
      });
      expect(getMaintenanceDecision(base({ pathname, authLoading: true }))).toEqual({
        mode: 'show-site', showAdminNotice: false,
      });
    }
    expect(isMaintenanceBypassPath('/admin-fake')).toBe(false);
    expect(isMaintenanceBypassPath('/login-help')).toBe(false);
  });

  it('never blocks the admin home preview iframe', () => {
    expect(getMaintenanceDecision(base({ isPreview: true }))).toEqual({
      mode: 'show-site', showAdminNotice: false,
    });
    expect(getMaintenanceDecision(base({ isPreview: true, isAdmin: true }))).toEqual({
      mode: 'show-site', showAdminNotice: false,
    });
  });
});
