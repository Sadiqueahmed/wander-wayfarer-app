import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.23.8';
import { googleMapsHeaders, googleMapsUrl, providerError } from '../_shared/googleMapsGateway.ts';

const BodySchema = z.object({
  input: z.string().trim().min(2).max(200),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

// Bias results toward Northeast India by default (max circle radius is 50 km)
const DEFAULT_BIAS = { latitude: 26.2006, longitude: 92.9376, radius: 50000 };

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: 'Enter at least 2 characters' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { input, lat, lng } = parsed.data;
    const center =
      typeof lat === 'number' && typeof lng === 'number'
        ? { latitude: lat, longitude: lng, radius: 50000 }
        : DEFAULT_BIAS;

    const response = await fetch(googleMapsUrl('places/v1/places:autocomplete'), {
      method: 'POST',
      headers: googleMapsHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        input,
        regionCode: 'IN',
        includedRegionCodes: ['IN'],
        languageCode: 'en',
        locationBias: {
          circle: { center: { latitude: center.latitude, longitude: center.longitude }, radius: center.radius },
        },
      }),
    });
    if (!response.ok) throw await providerError(response);
    const data = await response.json();

    return new Response(JSON.stringify({ suggestions: data.suggestions ?? [] }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('places-autocomplete error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Place search failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});