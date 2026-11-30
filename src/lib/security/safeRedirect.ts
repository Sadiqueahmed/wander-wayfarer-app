/**
 * Turns an untrusted `?redirect=` value into a path inside this site.
 *
 * Anything that could leave the site falls back to `fallback` ("/"):
 * absolute URLs, protocol-relative `//host`, and the tricks browsers fold
 * into `//host` (`/\host`, or tabs and newlines, which URL parsing drops).
 * Used for the signed-in redirect and for Google's OAuth `redirectTo`.
 */
export function safeRedirect(raw: string | null | undefined, fallback = "/"): string {
  if (!raw || !raw.startsWith("/")) return fallback;
  // Backslashes and control/space characters have no place in our own paths.
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000- \u007f]/.test(raw)) return fallback;
  if (raw.startsWith("//")) return fallback;

  // Belt and braces: let the URL parser confirm the origin doesn't change.
  const base = "https://ridgeloom.invalid";
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    return fallback;
  }
  if (url.origin !== base) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
