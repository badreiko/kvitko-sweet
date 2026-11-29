// netlify/functions/contact-form.cjs
const { Resend } = require('resend');
const {
  GENERIC_ERROR, escapeHtml, stripCrlf, isValidEmail, getHeader,
  getClientIp, readJsonBody, isHoneypotTripped,
} = require('./_lib/formGuard.cjs');
const { checkRateLimit } = require('./_lib/rateLimit.cjs');

const ALLOWED_ORIGINS = [
  'https://kvitko-sweet.netlify.app',
  'https://www.kvitko-sweet.netlify.app',
  'http://localhost:5173',
  'http://localhost:3000'
];

exports.handler = async function (event) {
  const origin = getHeader(event.headers, 'origin');
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];

  const headers = {
    'Access-Control-Allow-Origin': allowOrigin,
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json'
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

    const errors = {
      name: 'Zadejte prosím své jméno (nejvýše 100 znaků).',
      email: 'Zadejte prosím platný e-mail.',
      phone: 'Zadejte prosím platný telefon (nejvýše 30 znaků).',
      subject: 'Předmět může mít nejvýše 150 znaků.',
      message: 'Zpráva je povinná a může mít nejvýše 5000 znaků.',
    };
    const values = {};
    for (const field of Object.keys(errors)) {
      if (Object.hasOwn(data, field) && typeof data[field] !== 'string') {
        return { statusCode: 400, headers, body: JSON.stringify({ error: errors[field], field }) };
      }
      values[field] = (data[field] || '').trim();
    }
    const { name, email, phone, message } = values;
    const subject = values.subject || 'Obecný dotaz';
    const invalidField = !name || name.length > 100 ? 'name'
      : !isValidEmail(email) ? 'email'
      : phone.length > 30 || !/^[0-9 +()-]*$/.test(phone) ? 'phone'
      : subject.length > 150 ? 'subject'
      : !message || message.length > 5000 ? 'message' : null;
    if (invalidField) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: errors[invalidField], field: invalidField }) };
    }

    const apiKey = process.env.RESEND_API_KEY;
    const adminEmail = process.env.ADMIN_EMAIL || 'kvetiny.na.paloucku@gmail.com';

    if (!apiKey) {
      console.error('RESEND_API_KEY is not configured');
      return { statusCode: 500, headers, body: JSON.stringify({ error: GENERIC_ERROR }) };
    }

    const rate = await checkRateLimit({
      bucket: 'contact-form',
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
    const resend = new Resend(apiKey);
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeMessage = escapeHtml(message).replace(/\n/g, '<br>');

    const result = await resend.emails.send({
      from: stripCrlf('Kvitko Sweet <noreply@kvitko-sweet.netlify.app>'),
      to: stripCrlf(adminEmail),
      replyTo: stripCrlf(email),
      subject: stripCrlf(`Nová zpráva z kontaktního formuláře — ${name}: ${subject}`),
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Nová zpráva z kontaktního formuláře</h2>
          <p><strong>Jméno:</strong> ${safeName}</p>
          <p><strong>E-mail:</strong> ${safeEmail}</p>
          <p><strong>Telefon:</strong> ${escapeHtml(phone)}</p>
          <p><strong>Předmět:</strong> ${escapeHtml(subject)}</p>
          <hr>
          <p>${safeMessage}</p>
        </div>
      `
    });

    if (result.error) throw result.error;

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ok: true })
    };
  } catch (error) {
    console.error('Error processing contact form:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: GENERIC_ERROR })
    };
  }
};
