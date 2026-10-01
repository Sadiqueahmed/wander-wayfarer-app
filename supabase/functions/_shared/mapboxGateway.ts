const GATEWAY_BASE = 'https://connector-gateway.lovable.dev/mapbox';

export function mapboxHeaders(extra: Record<string, string> = {}) {
  const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
  const connectionApiKey = Deno.env.get('MAPBOX_API_KEY');
  if (!lovableApiKey || !connectionApiKey) {
    throw new Error('Mapbox connection is not configured');
  }

  return {
    Authorization: `Bearer ${lovableApiKey}`,
    'X-Connection-Api-Key': connectionApiKey,
    ...extra,
  };
}

export function mapboxUrl(path: string) {
  return `${GATEWAY_BASE}/${path.replace(/^\//, '')}`;
}

export async function providerError(response: Response): Promise<Error> {
  const details = await response.text();
  if (response.status === 403) {
    return new Error(`Mapbox access was denied. Check the connected token's scopes. ${details}`);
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
