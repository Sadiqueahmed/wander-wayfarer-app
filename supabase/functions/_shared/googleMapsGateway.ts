const GATEWAY_BASE = 'https://connector-gateway.lovable.dev/google_maps';

export function googleMapsHeaders(extra: Record<string, string> = {}) {
  const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
  const connectionApiKey = Deno.env.get('GOOGLE_MAPS_API_KEY');
  if (!lovableApiKey || !connectionApiKey) {
    throw new Error('Google Maps connection is not configured');
  }

  return {
    Authorization: `Bearer ${lovableApiKey}`,
    'X-Connection-Api-Key': connectionApiKey,
    ...extra,
  };
}

export function googleMapsUrl(path: string) {
  return `${GATEWAY_BASE}/${path.replace(/^\//, '')}`;
}

export async function providerError(response: Response): Promise<Error> {
  const details = await response.text();
  if (response.status === 403) {
    return new Error(`Google Maps access was denied. Check that the required API is enabled for the connected key. ${details}`);
  }
  return new Error(`Google Maps request failed [${response.status}]: ${details}`);
}