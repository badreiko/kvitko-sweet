// src/utils/blogTracking.ts
//
// Guest views are deduplicated per post in the browser for 30 minutes.
// Signed-in views also use server-side userId deduplication.
// Likes use the signed-in user's interaction documents as the source of truth.

import { recordPostView, recordPostInteraction, removePostInteraction, hasPostLike, InteractionType } from "@/firebase/services/blogAnalyticsService";

import { toast } from "sonner";

const VIEW_KEY_PREFIX = "kvitko:blog:viewed:";
const LIKE_KEY_PREFIX = "kvitko:blog:liked:";
const memoryTimestamps = new Map<string, number>();
const VIEW_TTL_MS = 30 * 60 * 1000; // 30 минут — как на сервере

function readTs(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    return raw ? Number(raw) || 0 : memoryTimestamps.get(key) ?? 0;
  } catch {
    return memoryTimestamps.get(key) ?? 0;
  }
}

function writeTs(key: string, ts: number) {
  memoryTimestamps.set(key, ts);
  try {
    localStorage.setItem(key, String(ts));
  } catch {
    // localStorage может быть заблокирован (Safari private) — молча идём дальше.
  }
}

/**
 * Записать просмотр статьи. Не бросает — analytics fire-and-forget.
 */
export async function trackBlogView(postId: string, userId?: string): Promise<void> {
  const key = VIEW_KEY_PREFIX + postId;
  const lastView = readTs(key);
  const now = Date.now();

  if (now - lastView < VIEW_TTL_MS) {
    return; // уже засчитан недавно
  }
  writeTs(key, now);

  try {
    await recordPostView(postId, {
      userId,
      ip: userId ? "auth" : "",
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "unknown",
      referer: typeof document !== "undefined" ? document.referrer : undefined,
    });
  } catch (err) {
    // Не рушим страницу из-за трекинга.
    console.warn("[blogTracking] recordPostView failed:", err);
  }
}

/**
 * Лайк / анлайк. Возвращает новое состояние (true = теперь лайкнуто).
 */
export async function toggleBlogLike(postId: string, userId?: string): Promise<boolean> {
  if (!userId) {
    toast.info('Pro označení "To se mi líbí" se prosím přihlaste.');
    return false;
  }
  const key = LIKE_KEY_PREFIX + userId + ":" + postId;
  const alreadyLiked = await hasPostLike(postId, userId);
  if (alreadyLiked) {
    await removePostInteraction(postId, InteractionType.LIKE, userId);
  } else {
    await recordPostInteraction(postId, InteractionType.LIKE, userId);
  }
  writeTs(key, alreadyLiked ? 0 : Date.now());
  return !alreadyLiked;
}

export function hasLikedBlog(postId: string, userId?: string): boolean {
  return readTs(LIKE_KEY_PREFIX + (userId ? userId + ":" : "") + postId) > 0;
}
