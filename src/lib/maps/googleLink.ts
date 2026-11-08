/**
 * "Open in Google Maps" deep link: no API key, no cost. Opens the Google Maps
 * app on phones (or the website) at the exact spot, with directions one tap away.
 */
export function googleMapsLink(lat: number, lng: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/** Google Maps search for a place with no pin yet, e.g. "Lama's homestay, Shergaon, Arunachal Pradesh". */
export function googleMapsSearchLink(query: string): string | null {
  const q = query.trim();
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}
