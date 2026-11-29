const { HONEYPOT_FIELD, isHoneypotTripped } = require('./honeypot.cjs');

const MAX_BODY_BYTES = 16 * 1024;
const GENERIC_ERROR = 'Něco se pokazilo. Zkuste to prosím znovu.';
const rateLimits = new Map();
const MAX_RATE_LIMIT_ENTRIES = 10000;

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripCrlf(value) {
  return String(value).replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, '');
}

function isValidEmail(value) {
  return typeof value === 'string' && value.length <= 254 &&
    /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:]{2,}$/.test(value) &&
    !/[\x00-\x1f\x7f-\x9f]/.test(value);
}

function getHeader(headers, name) {
  const key = Object.keys(headers || {}).find(key => key.toLowerCase() === name.toLowerCase());
  return key && typeof headers[key] === 'string' ? headers[key] : '';
}

function getClientIp(event) {
  const headers = event && event.headers;
  const nf = getHeader(headers, 'x-nf-client-connection-ip').trim();
  if (nf) return nf;
  const xff = getHeader(headers, 'x-forwarded-for');
  if (xff) {
    const parts = xff.split(',').map((part) => part.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return 'unknown';
}

function readJsonBody(event, maxBytes = MAX_BODY_BYTES) {
  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || '', 'base64')
    : event.body || '';
  if (Buffer.byteLength(rawBody) > maxBytes) {
    return { ok: false, statusCode: 413, error: 'Požadavek je příliš velký.' };
  }
  try {
    const data = JSON.parse(rawBody.toString());
    if (data === null || typeof data !== 'object' || Array.isArray(data) ||
        Object.getPrototypeOf(data) !== Object.prototype) {
      return { ok: false, statusCode: 400, error: 'Neplatná data.' };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, statusCode: 400, error: 'Neplatná data.' };
  }
}

function checkRateLimit(bucket, ip, { limit = 5, windowMs = 10 * 60 * 1000 } = {}) {
  // Best-effort per function instance: serverless instances do not share memory.
  // This is only a first line of defence, not a distributed rate limiter.
  const now = Date.now();
  for (const [key, entry] of rateLimits) {
    if (entry.expiresAt <= now) rateLimits.delete(key);
  }
  const key = `${bucket}:${ip}`;
  let entry = rateLimits.get(key);
  if (!entry) {
    // Bound memory even when requests arrive from many distinct IP addresses.
    if (rateLimits.size >= MAX_RATE_LIMIT_ENTRIES) {
      const retryAfterSec = Math.max(1, Math.ceil(
        (Math.min(...Array.from(rateLimits.values(), entry => entry.expiresAt)) - now) / 1000
      ));
      return { limited: true, retryAfterSec };
    }
    entry = { count: 0, expiresAt: now + windowMs };
    rateLimits.set(key, entry);
  }
  if (entry.count >= limit) {
    return { limited: true, retryAfterSec: Math.max(1, Math.ceil((entry.expiresAt - now) / 1000)) };
  }
  entry.count += 1;
  return { limited: false, retryAfterSec: 0 };
}

module.exports = {
  MAX_BODY_BYTES, GENERIC_ERROR, HONEYPOT_FIELD, isHoneypotTripped,
  escapeHtml, stripCrlf, isValidEmail,
  getHeader, getClientIp, readJsonBody, checkRateLimit,
  __resetRateLimit: () => rateLimits.clear(),
};
