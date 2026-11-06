import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { mapboxHeaders, mapboxUrl, providerError } from '../_shared/mapboxGateway.ts'

import { guarded } from "../_shared/guard.ts";
// Northeast India bias point (lng,lat)
const PROXIMITY = '92.5,26.2'

serve(guarded({ fn: 'places-autocomplete', auth: 'optional', dailyLimit: 1000, guestDailyLimit: 300 }, async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json().catch(() => ({}))
    const input = (body.input ?? '').trim()

    if (!input) {
      return new Response(
        JSON.stringify({ error: 'input is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const apiUrl = mapboxUrl(
      `search/searchbox/v1/suggest?q=${encodeURIComponent(input)}&country=in&proximity=${PROXIMITY}&limit=8&language=en&session_token=${crypto.randomUUID()}`
    )

    const response = await fetch(apiUrl, { headers: mapboxHeaders() })
    if (!response.ok) throw await providerError(response)
    const data = await response.json()

    // Map Search Box suggestions into the placePrediction shape the frontend uses
    const suggestions = (data.suggestions ?? []).map((s: any) => ({
      placePrediction: {
        placeId: s.mapbox_id,
        text: { text: [s.name, s.place_formatted].filter(Boolean).join(', ') },
        structuredFormat: {
          mainText: { text: s.name ?? '' },
          secondaryText: { text: s.place_formatted ?? '' },
        },
      },
    }))

    return new Response(
      JSON.stringify({ suggestions }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in places-autocomplete function:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
}));
