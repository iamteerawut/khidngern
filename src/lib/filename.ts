/**
 * A file name that is safe on phones and computers but keeps Thai (letters, vowels and tone marks).
 * Marks are kept only when attached to a letter or digit, so an emoji's invisible selector doesn't leak through.
 */
export const tripFileName = (prefix: string, tripName: string, extension: string) => {
  const clean = tripName
    .replace(/(?<![\p{L}\p{N}\p{M}])\p{M}+/gu, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
  return `${prefix}-${clean || "trip"}.${extension}`;
};

export const slipFileName = (tripName: string) => tripFileName("settle-up", tripName, "png");
