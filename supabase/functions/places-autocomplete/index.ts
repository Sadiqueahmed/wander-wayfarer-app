import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.23.8';
import { googleMapsHeaders, googleMapsUrl, providerError } from '../_shared/googleMapsGateway.ts';

const BodySchema = z.object({ input: z.string().trim().min(2).max(200) });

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

    const response = await fetch(googleMapsUrl('places/v1/places:autocomplete'), {
      method: 'POST',
      headers: googleMapsHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ input: parsed.data.input, regionCode: 'IN' }),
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