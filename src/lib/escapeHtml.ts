/**
 * Escape text for interpolation into an HTML string (e.g. Mapbox
 * `Popup.setHTML`). Use it on every value that isn't a hard-coded literal:
 * user-submitted data rendered as HTML is a stored-XSS hole.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
