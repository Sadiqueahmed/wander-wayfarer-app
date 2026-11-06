import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { mapboxHeaders, mapboxUrl, providerError } from '../_shared/mapboxGateway.ts'

import { guarded } from "../_shared/guard.ts";
// Legacy Google place types → Mapbox category slugs
const CATEGORY_MAP: Record<string, string> = {
  gas_station: 'fuel',
  restaurant: 'restaurant',
  cafe: 'cafe',
  lodging: 'hotel',
  hospital: 'hospital',
  pharmacy: 'pharmacy',
  atm: 'atm',
  parking: 'parking',
  campground: 'campground',
}

serve(guarded({ fn: 'places-nearby', auth: 'optional', dailyLimit: 200, guestDailyLimit: 50 }, async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json().catch(() => ({}))
    const location = body.location // "lat,lng"
    const type = body.type ?? 'restaurant'

    if (!location) {
      return new Response(
        JSON.stringify({ error: 'location is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const [lat, lng] = String(location).split(',').map(Number)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return new Response(
        JSON.stringify({ error: 'location must be "lat,lng"' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const category = CATEGORY_MAP[type] ?? type
    const apiUrl = mapboxUrl(
      `search/searchbox/v1/category/${encodeURIComponent(category)}?proximity=${lng},${lat}&limit=10&language=en&country=in`
    )

    const response = await fetch(apiUrl, { headers: mapboxHeaders() })
    if (!response.ok) throw await providerError(response)
    const data = await response.json()

    // Map into the legacy Google nearby-search shape the frontend consumes
    const results = (data.features ?? []).map((f: any) => ({
      place_id: f.properties?.mapbox_id,
      name: f.properties?.name,
      vicinity: f.properties?.place_formatted || f.properties?.full_address || '',
      rating: undefined,
      opening_hours: undefined,
      geometry: {
        location: {
          lat: f.geometry?.coordinates?.[1],
          lng: f.geometry?.coordinates?.[0],
        },
      },
    }))

    return new Response(
      JSON.stringify({ results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in places-nearby function:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
}));
