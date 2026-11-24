/**
 * Post text rules for the feed: when to offer Translate.
 *
 * Most posts are in English, so a Translate link under every one is noise.
 * We offer it only when a good share of the letters are in a non-Latin script
 * (Assamese/Bengali, Devanagari, Meitei Mayek and so on). Romanised Hindi or
 * Assamese ("bhal rasta") is Latin script and gets no link; riders read it as is.
 */
const LETTER = /\p{L}/gu;
const LATIN = /\p{Script=Latin}/gu;

/** The share of non-Latin letters above which a post gets a Translate link. */
export const NON_LATIN_SHARE = 0.3;

export const needsTranslation = (text: string | null | undefined): boolean => {
  if (!text) return false;
  const letters = text.match(LETTER)?.length ?? 0;
  if (letters === 0) return false;
  const latin = text.match(LATIN)?.length ?? 0;
  return (letters - latin) / letters >= NON_LATIN_SHARE;
};
