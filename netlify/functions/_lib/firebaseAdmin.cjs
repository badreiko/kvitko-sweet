// netlify/functions/_lib/firebaseAdmin.cjs
// Ленивая инициализация Firebase Admin SDK, общая для всех Netlify-функций.
// Вызывается через объект модуля (firebaseAdmin.getAdmin()), чтобы тесты могли подменять getAdmin.

let adminCache = null;

/**
 * Очищает и нормализует FIREBASE_PRIVATE_KEY из env:
 * 1) trim;
 * 2) снимает ровно одну пару обрамляющих одинарных или двойных кавычек;
 * 3) заменяет литеральные последовательности `\n` на реальные переносы строк.
 */
function parsePrivateKey(raw) {
  if (typeof raw !== 'string') return '';
  let s = raw.trim();
  if (!s) return '';
  if (
    s.length >= 2 &&
    ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
  ) {
    s = s.slice(1, -1);
  }
  return s.replace(/\\n/g, '\n');
}

/** Ленивая инициализация Admin SDK. Возвращает null, если нет учётных данных. */
function getAdmin() {
  if (adminCache) return adminCache;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = parsePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
  if (!projectId || !clientEmail || !privateKey) return null;

  const { initializeApp, getApps, cert } = require('firebase-admin/app');
  const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
  const { getAuth } = require('firebase-admin/auth');

  const APP_NAME = 'kvitko-admin';
  const app =
    getApps().find((a) => a.name === APP_NAME) ||
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId }, APP_NAME);

  adminCache = { db: getFirestore(app), auth: getAuth(app), FieldValue, Timestamp };
  return adminCache;
}

module.exports = {
  parsePrivateKey,
  getAdmin,
};
