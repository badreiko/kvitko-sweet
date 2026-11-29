export const isValidMapEmbedUrl = (url: unknown): boolean => {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' &&
      ['www.google.com', 'maps.google.com', 'google.com'].includes(parsed.hostname) &&
      !parsed.username && !parsed.password &&
      parsed.pathname.startsWith('/maps/embed');
  } catch {
    return false;
  }
};

export const getSafeMapEmbedUrl = (url: unknown): string | null => {
  return typeof url === 'string' && isValidMapEmbedUrl(url) ? url.trim() : null;
};
