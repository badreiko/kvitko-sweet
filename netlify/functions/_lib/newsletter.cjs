// netlify/functions/_lib/newsletter.cjs
// Чистые хелперы и шаблоны писем для double opt-in подписки на newsletter.

const crypto = require('crypto');
const { escapeHtml } = require('./formGuard.cjs');

const DEFAULT_SITE_URL = 'https://kvitko-sweet.netlify.app';
const PENDING_TTL_MS = 48 * 60 * 60 * 1000;
const EMAIL_THROTTLE_WINDOW_MS = 10 * 60 * 1000;
const TOKEN_RE = /^[0-9a-f]{64}$/;

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

function isValidToken(token) {
  return typeof token === 'string' && TOKEN_RE.test(token);
}

function pendingExpiryMs(nowMs = Date.now()) {
  return nowMs + PENDING_TTL_MS;
}

function isPendingExpired(expiresAtMs, nowMs = Date.now()) {
  if (typeof expiresAtMs !== 'number' || !Number.isFinite(expiresAtMs)) return true;
  return expiresAtMs <= nowMs;
}

function getSiteUrl(env = process.env) {
  const raw = env && typeof env.SITE_URL === 'string' ? env.SITE_URL.trim() : '';
  if (!raw || !/^https?:\/\//i.test(raw)) return DEFAULT_SITE_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return DEFAULT_SITE_URL;
  } catch {
    return DEFAULT_SITE_URL;
  }
  return raw.replace(/\/+$/, '');
}

function buildConfirmUrl(siteUrl, token) {
  const base = typeof siteUrl === 'string' && siteUrl ? siteUrl.replace(/\/+$/, '') : DEFAULT_SITE_URL;
  return `${base}/.netlify/functions/newsletter-confirm?token=${encodeURIComponent(token)}`;
}

function buildConfirmationEmail(confirmUrl, siteUrl = DEFAULT_SITE_URL) {
  const safeUrl = escapeHtml(confirmUrl);
  const safeSiteUrl = escapeHtml(siteUrl);
  const displayHost = escapeHtml(siteUrl.replace(/^https?:\/\//i, ''));
  return {
    subject: 'Potvrďte odběr novinek Kvitko Sweet',
    html: `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #4CAF50, #8BC34A); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">🌸 Kvitko Sweet</h1>
          </div>
          <div style="padding: 30px; background: #f9f9f9;">
            <h2 style="color: #333;">Potvrďte odběr novinek</h2>
            <p>Děkujeme za zájem o novinky z Kvitko Sweet. Pro dokončení přihlášení prosím potvrďte svou e-mailovou adresu kliknutím na tlačítko níže.</p>
            <p style="text-align: center; margin: 30px 0;">
              <a href="${safeUrl}"
                 style="display: inline-block; background: #4CAF50; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">
                Potvrdit odběr novinek
              </a>
            </p>
            <p style="color: #666; font-size: 13px;">
              Pokud jste se k odběru nepřihlásili, můžete tento e-mail jednoduše ignorovat — nic se nestane a vaše adresa bude do 48 hodin automaticky smazána.
            </p>
          </div>
          <div style="background: #333; color: white; padding: 20px; text-align: center; font-size: 12px;">
            <p style="margin: 0;">Kvitko Sweet · Praha</p>
            <p style="margin: 5px 0 0 0;">
              <a href="${safeSiteUrl}" style="color: #8BC34A;">${displayHost}</a>
            </p>
          </div>
        </div>
      `,
  };
}

function buildWelcomeEmail() {
  return {
    subject: 'Vítejte v Kvitko Sweet 🌸',
    html: `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #4CAF50, #8BC34A); padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0;">🌸 Vítejte!</h1>
          </div>
          <div style="padding: 30px; background: #f9f9f9;">
            <h2 style="color: #333;">Děkujeme za odběr novinek</h2>
            <p>Jsme rádi, že jste s námi. Budeme vám posílat inspiraci a novinky ze světa květin.</p>
            <p style="text-align: center; margin-top: 30px;">
              <a href="https://kvitko-sweet.netlify.app/catalog"
                 style="display: inline-block; background: #4CAF50; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">
                Prohlédnout katalog
              </a>
            </p>
          </div>
          <div style="background: #333; color: white; padding: 20px; text-align: center; font-size: 12px;">
            <p style="margin: 0;">Kvitko Sweet · Praha</p>
            <p style="margin: 5px 0 0 0;">
              <a href="https://kvitko-sweet.netlify.app" style="color: #8BC34A;">kvitko-sweet.netlify.app</a>
            </p>
          </div>
        </div>
      `,
  };
}

function buildAdminNotificationEmail(email) {
  const safeEmail = escapeHtml(email);
  return {
    subject: '🆕 Nový odběratel newsletteru',
    html: `
          <p>Přihlásil se nový odběratel:</p>
          <p><strong>${safeEmail}</strong></p>
        `,
  };
}

module.exports = {
  DEFAULT_SITE_URL,
  PENDING_TTL_MS,
  EMAIL_THROTTLE_WINDOW_MS,
  generateToken,
  isValidToken,
  pendingExpiryMs,
  isPendingExpired,
  getSiteUrl,
  buildConfirmUrl,
  buildConfirmationEmail,
  buildWelcomeEmail,
  buildAdminNotificationEmail,
};
