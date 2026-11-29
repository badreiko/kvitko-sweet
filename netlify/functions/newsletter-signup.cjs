// Newsletter signup (double opt-in / GDPR): creates a pending confirmation token
// in Firestore and sends a confirmation email. Actual subscription happens only
// after clicking the confirmation link in newsletter-confirm.cjs.

const { Resend } = require('resend');
const firebaseAdmin = require('./_lib/firebaseAdmin.cjs');
const {
  GENERIC_ERROR, stripCrlf, isValidEmail, getHeader,
  getClientIp, readJsonBody, isHoneypotTripped,
} = require('./_lib/formGuard.cjs');
const { checkRateLimit } = require('./_lib/rateLimit.cjs');
const {
  EMAIL_THROTTLE_WINDOW_MS,
  generateToken,
  pendingExpiryMs,
  getSiteUrl,
  buildConfirmUrl,
  buildConfirmationEmail,
} = require('./_lib/newsletter.cjs');

const ALLOWED_ORIGINS = [
  'https://kvitko-sweet.netlify.app',
  'https://www.kvitko-sweet.netlify.app',
  'http://localhost:5173',
  'http://localhost:3000',
];

exports.handler = async function (event) {
  const origin = getHeader(event.headers, 'origin');
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];

  const headers = {
    'Access-Control-Allow-Origin': allowOrigin,
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Metoda není povolena.' }) };
  }

  try {
    const parsed = readJsonBody(event);
    if (!parsed.ok) {
      return { statusCode: parsed.statusCode, headers, body: JSON.stringify({ error: parsed.error }) };
    }
    const data = parsed.data;
    if (isHoneypotTripped(data)) {
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
    }

    const email = typeof data.email === 'string' ? data.email.trim() : '';
    if (!isValidEmail(email)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Zadejte prosím platný e-mail.', field: 'email' }),
      };
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error('newsletter-signup: RESEND_API_KEY is not configured');
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: GENERIC_ERROR }),
      };
    }

    let admin;
    try {
      admin = firebaseAdmin.getAdmin();
    } catch (err) {
      console.error('newsletter-signup: admin init failed', err);
      admin = null;
    }
    if (!admin) {
      console.error('newsletter-signup: Firebase Admin credentials are not configured');
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: GENERIC_ERROR }),
      };
    }

    const rate = await checkRateLimit({
      bucket: 'newsletter-signup',
      key: getClientIp(event),
      max: 5,
      windowMs: 10 * 60 * 1000,
      fallbackToMemory: true,
    });
    if (rate.limited) {
      return {
        statusCode: 429,
        headers: { ...headers, 'Retry-After': String(rate.retryAfterSec) },
        body: JSON.stringify({ error: 'Příliš mnoho požadavků, zkuste to později.' }),
      };
    }

    // Per-recipient throttle: silently succeed without sending a second confirmation email.
    const normalizedEmail = email.toLowerCase();
    const emailRate = await checkRateLimit({
      bucket: 'newsletter-email',
      key: normalizedEmail,
      max: 1,
      windowMs: EMAIL_THROTTLE_WINDOW_MS,
      fallbackToMemory: true,
    });
    if (emailRate.limited) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ ok: true }),
      };
    }

    const token = generateToken();
    const pendingRef = admin.db.collection('newsletterPending').doc(token);
    await pendingRef.set({
      email: normalizedEmail,
      createdAt: admin.FieldValue.serverTimestamp(),
      // Для TTL-политики Firestore (поле expiresAt).
      expiresAt: admin.Timestamp.fromMillis(pendingExpiryMs(Date.now())),
    });

    const siteUrl = getSiteUrl(process.env);
    const confirmUrl = buildConfirmUrl(siteUrl, token);
    const confirmation = buildConfirmationEmail(confirmUrl, siteUrl);

    const resend = new Resend(apiKey);
    try {
      const sendResult = await resend.emails.send({
        from: stripCrlf('Kvitko Sweet <noreply@kvitko-sweet.netlify.app>'),
        to: stripCrlf(normalizedEmail),
        subject: stripCrlf(confirmation.subject),
        html: confirmation.html,
      });
      if (sendResult && sendResult.error) throw sendResult.error;
    } catch (sendErr) {
      try {
        await pendingRef.delete();
      } catch (delErr) {
        console.warn('newsletter-signup: failed to delete pending doc after send failure:', delErr);
      }
      throw sendErr;
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ok: true }),
    };
  } catch (error) {
    console.error('Newsletter signup error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: GENERIC_ERROR }),
    };
  }
};
