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

/**
 * Google Maps searching for something around a spot (R2.2: Ride Mode's Fuel
 * and Dhaba buttons). With the rider's GPS fix the search is centred there, so
 * it doesn't depend on Google Maps' own location; without one it's "near me".
 * Opens the Google Maps app on phones.
 */
export function googleMapsNearbyLink(query: string, here?: { lat: number; lng: number } | null): string {
  const q = encodeURIComponent(query.trim()).replace(/%20/g, "+");
  if (here && Number.isFinite(here.lat) && Number.isFinite(here.lng) && Math.abs(here.lat) <= 90 && Math.abs(here.lng) <= 180) {
    return `https://www.google.com/maps/search/${q}/@${here.lat.toFixed(5)},${here.lng.toFixed(5)},14z`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${q}+near+me`;
}
