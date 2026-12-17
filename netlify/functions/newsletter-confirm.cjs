// netlify/functions/newsletter-confirm.cjs
// Подтверждение подписки на newsletter (double opt-in, GDPR).
// GET /.netlify/functions/newsletter-confirm?token=<64-hex>

const { Resend } = require('resend');
const firebaseAdmin = require('./_lib/firebaseAdmin.cjs');
const { stripCrlf, isValidEmail } = require('./_lib/formGuard.cjs');
const {
  isValidToken,
  isPendingExpired,
  getSiteUrl,
  buildWelcomeEmail,
  buildAdminNotificationEmail,
} = require('./_lib/newsletter.cjs');

const DEFAULT_ADMIN_EMAIL = 'kvetiny.na.paloucku@gmail.com';

function isExistingContactError(error) {
  if (!error || typeof error !== 'object') return false;
  if (error.statusCode === 409 && error.name !== 'invalid_idempotent_request' && error.name !== 'concurrent_idempotent_requests') {
    return true;
  }
  const message = typeof error.message === 'string' ? error.message.toLowerCase() : '';
  return /already exists/.test(message) && (error.name === 'validation_error' || error.statusCode === 409 || error.statusCode === 422);
}

function redirect(siteUrl, status) {
  return {
    statusCode: 302,
    headers: {
      Location: `${siteUrl}/?newsletter=${status}`,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
    body: '',
  };
}

exports.handler = async function (event) {
  if (!event || event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
      body: JSON.stringify({ error: 'Metoda není povolena.' }),
    };
  }

  const siteUrl = getSiteUrl(process.env);

  try {
    const token = event.queryStringParameters && event.queryStringParameters.token;
    if (!isValidToken(token)) {
      return redirect(siteUrl, 'invalid');
    }

    const apiKey = process.env.RESEND_API_KEY;
    let admin = null;
    try {
      admin = firebaseAdmin.getAdmin();
    } catch (err) {
      console.error('newsletter-confirm: admin init failed', err);
      admin = null;
    }
    if (!admin || !apiKey) {
      console.error('newsletter-confirm: missing Firebase Admin credentials or RESEND_API_KEY');
      return redirect(siteUrl, 'error');
    }

    const pendingRef = admin.db.collection('newsletterPending').doc(token);
    const snap = await pendingRef.get();
    if (!snap.exists) {
      return redirect(siteUrl, 'invalid');
    }

    const data = snap.data() || {};
    const expiresAtMs =
      data.expiresAt && typeof data.expiresAt.toMillis === 'function'
        ? data.expiresAt.toMillis()
        : typeof data.expiresAt === 'number'
          ? data.expiresAt
          : NaN;

    if (isPendingExpired(expiresAtMs, Date.now())) {
      try {
        await pendingRef.delete();
      } catch (delErr) {
        console.warn('newsletter-confirm: failed to delete expired pending doc:', delErr);
      }
      return redirect(siteUrl, 'expired');
    }

    const email = typeof data.email === 'string' ? data.email.trim() : '';
    if (!isValidEmail(email)) {
      try {
        await pendingRef.delete();
      } catch (delErr) {
        console.warn('newsletter-confirm: failed to delete invalid pending doc:', delErr);
      }
      return redirect(siteUrl, 'invalid');
    }

    const resend = new Resend(apiKey);

    // Без отдельной аудитории SDK сохраняет подписчика в общем списке Contacts.
    // До подтверждения записи сохраняем токен, чтобы ссылку можно было открыть снова.
    const audienceId = process.env.RESEND_AUDIENCE_ID?.trim();
    const contact = await resend.contacts.create({
      email,
      ...(audienceId ? { audienceId } : {}),
      unsubscribed: false,
    });
    const contactSaved = (!contact?.error && Boolean(contact?.data?.id)) || isExistingContactError(contact?.error);
    if (!contactSaved) {
      console.error('newsletter-confirm: contact was not saved:', contact?.error?.name);
      return redirect(siteUrl, 'error');
    }

    // 2. Отправить приветственное письмо (ошибка не отменяет подтверждение).
    const welcome = buildWelcomeEmail();
    try {
      const welcomeResult = await resend.emails.send({
        from: stripCrlf('Kvitko Sweet <noreply@kvitko-sweet.netlify.app>'),
        to: stripCrlf(email),
        subject: stripCrlf(welcome.subject),
        html: welcome.html,
      });
      if (welcomeResult && welcomeResult.error) {
        console.warn('newsletter-confirm: failed to send welcome email:', welcomeResult.error);
      }
    } catch (welcomeErr) {
      console.warn('newsletter-confirm: failed to send welcome email:', welcomeErr);
    }

    // 3. Уведомить админа о новом подтверждённом подписчике (best effort).
    const adminEmail = process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
    const adminNotice = buildAdminNotificationEmail(email);
    try {
      const adminResult = await resend.emails.send({
        from: stripCrlf('Kvitko Sweet <noreply@kvitko-sweet.netlify.app>'),
        to: stripCrlf(adminEmail),
        subject: stripCrlf(adminNotice.subject),
        html: adminNotice.html,
      });
      if (adminResult && adminResult.error) {
        console.warn('newsletter-confirm: failed to notify admin:', adminResult.error);
      }
    } catch (adminErr) {
      console.warn('newsletter-confirm: failed to notify admin:', adminErr);
    }

    // 4. Удалить использованный токен.
    try {
      await pendingRef.delete();
    } catch (delErr) {
      console.warn('newsletter-confirm: failed to delete pending doc:', delErr);
    }

    return redirect(siteUrl, 'confirmed');
  } catch (err) {
    console.error('newsletter-confirm: unexpected error:', err);
    return redirect(siteUrl, 'error');
  }
};
