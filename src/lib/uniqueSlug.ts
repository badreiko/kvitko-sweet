export const MAX_SLUG_ATTEMPTS = 50;

export const generateUniqueSlug = async (
  base: string,
  exists: (slug: string) => Promise<boolean>,
  random: () => number = Math.random
): Promise<string> => {
  for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt++) {
    const candidate = attempt === 1 ? base : `${base}-${attempt}`;
    if (!(await exists(candidate))) return candidate;
  }

  const suffix = Math.floor(random() * 36 ** 6).toString(36).padStart(6, '0');
  return `${base}-${suffix}`;
};
