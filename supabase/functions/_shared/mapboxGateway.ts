// Direct Mapbox API gateway for edge functions.
//
// Required secret: MAPBOX_ACCESS_TOKEN
//   Set with `supabase secrets set MAPBOX_ACCESS_TOKEN=pk.xxxxx`

const MAPBOX_BASE = 'https://api.mapbox.com';

/**
 * Build the full Mapbox URL for a given path, with access_token injected.
 * @param path - Mapbox API path, e.g. `search/geocode/v6/forward?q=...`
 */
export function mapboxUrl(path: string): string {
  const token = Deno.env.get('MAPBOX_ACCESS_TOKEN');
  if (!token) {
    throw new Error(
      'Mapbox is not configured. Set the MAPBOX_ACCESS_TOKEN secret for edge functions.',
    );
  }
  const cleanPath = path.replace(/^\//, '');
  const url = `${MAPBOX_BASE}/${cleanPath}`;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}access_token=${token}`;
}

/**
 * Standard headers for Mapbox API requests.
 * No auth header needed — Mapbox uses the query-string token.
 */
export function mapboxHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...extra,
  };
}

export async function providerError(response: Response): Promise<Error> {
  const details = await response.text();
  if (response.status === 403) {
    return new Error(`Mapbox access was denied. Check the token's scopes. ${details}`);
  }
  if (response.status === 401) {
    return new Error(`Mapbox authentication failed. Verify MAPBOX_ACCESS_TOKEN is valid. ${details}`);
  }
  return new Error(`Mapbox request failed [${response.status}]: ${details}`);
}

/** Encode [lng,lat][] coordinate pairs as a standard encoded polyline. */
export function encodePolyline(coords: [number, number][]): string {
  let result = '';
  let prevLat = 0;
  let prevLng = 0;

  const encodeValue = (value: number) => {
    let v = value < 0 ? ~(value << 1) : value << 1;
    while (v >= 0x20) {
      result += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    result += String.fromCharCode(v + 63);
  };

  for (const [lng, lat] of coords) {
    const latE5 = Math.round(lat * 1e5);
    const lngE5 = Math.round(lng * 1e5);
    encodeValue(latE5 - prevLat);
    encodeValue(lngE5 - prevLng);
    prevLat = latE5;
    prevLng = lngE5;
  }
  return result;
}
