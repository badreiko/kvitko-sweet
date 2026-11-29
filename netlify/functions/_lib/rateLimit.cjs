// netlify/functions/_lib/rateLimit.cjs
// Общий rate limiter на базе Firestore (с опциональным fallback на in-memory в formGuard).

const crypto = require('crypto');
const firebaseAdmin = require('./firebaseAdmin.cjs');
const formGuard = require('./formGuard.cjs');

const RATE_LIMIT = { MAX: 5, WINDOW_MS: 10 * 60 * 1000 };

function hashClientKey(key, salt) {
  return crypto.createHash('sha256').update(`${salt || ''}|${key || 'unknown'}`).digest('hex').slice(0, 40);
}

/**
 * Фиксированное окно: state = { count, windowStart } | null.
 * Возвращает { allowed, next } — next записывается обратно в rateLimits/{bucket}_{hash}.
 */
function evaluateRateLimit(state, nowMs, max = RATE_LIMIT.MAX, windowMs = RATE_LIMIT.WINDOW_MS) {
  const valid =
    state &&
    typeof state.windowStart === 'number' &&
    typeof state.count === 'number' &&
    nowMs - state.windowStart < windowMs &&
    nowMs >= state.windowStart;
  if (!valid) return { allowed: true, next: { count: 1, windowStart: nowMs } };
  if (state.count >= max) return { allowed: false, next: state };
  return { allowed: true, next: { count: state.count + 1, windowStart: state.windowStart } };
}

/**
 * Распределённый rate limit в коллекции `rateLimits/{bucket}_{hash}`.
 * При отсутствии Admin SDK или ошибке Firestore (если fallbackToMemory = true)
 * переключается на in-memory limiter из formGuard.cjs.
 */
async function checkRateLimit({
  bucket,
  key,
  max = RATE_LIMIT.MAX,
  windowMs = RATE_LIMIT.WINDOW_MS,
  fallbackToMemory = true,
}) {
  let admin = null;
  try {
    admin = firebaseAdmin.getAdmin();
  } catch (err) {
    if (!fallbackToMemory) throw err;
    console.warn(`rateLimit(${bucket}): admin init failed, falling back to memory`, err);
    return formGuard.checkRateLimit(bucket, key, { limit: max, windowMs });
  }

  if (!admin) {
    if (!fallbackToMemory) {
      throw new Error('Firebase Admin credentials are not configured');
    }
    return formGuard.checkRateLimit(bucket, key, { limit: max, windowMs });
  }

  const salt = process.env.RATE_LIMIT_SALT || process.env.FIREBASE_PROJECT_ID || '';
  const hashed = hashClientKey(key, salt);
  const ref = admin.db.collection('rateLimits').doc(`${bucket}_${hashed}`);

  try {
    return await admin.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists ? snap.data() : null;
      const now = Date.now();
      const { allowed, next } = evaluateRateLimit(
        data ? { count: data.count, windowStart: data.windowStart } : null,
        now,
        max,
        windowMs
      );
      if (allowed) {
        tx.set(ref, {
          count: next.count,
          windowStart: next.windowStart,
          scope: bucket,
          // Для TTL-политики Firestore (поле expiresAt), если она настроена.
          expiresAt: admin.Timestamp.fromMillis(next.windowStart + windowMs),
          updatedAt: admin.FieldValue.serverTimestamp(),
        });
        return { limited: false, retryAfterSec: 0 };
      }
      const retryAfterSec = Math.max(1, Math.ceil((next.windowStart + windowMs - now) / 1000));
      return { limited: true, retryAfterSec };
    });
  } catch (err) {
    if (!fallbackToMemory) throw err;
    console.warn(`rateLimit(${bucket}): Firestore error, falling back to memory`, err);
    return formGuard.checkRateLimit(bucket, key, { limit: max, windowMs });
  }
}

module.exports = {
  RATE_LIMIT,
  hashClientKey,
  evaluateRateLimit,
  checkRateLimit,
};
