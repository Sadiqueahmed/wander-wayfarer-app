import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { mapboxHeaders, mapboxUrl, providerError } from '../_shared/mapboxGateway.ts'

import { guarded } from "../_shared/guard.ts";
// Maps Mapbox Geocoding v6 features into the legacy Google-style shape the
// frontend already consumes: { results: [{ formatted_address, place_id, geometry.location }] }
function toLegacyResults(features: any[]) {
  return (features ?? []).map((f: any) => ({
    formatted_address: f.properties?.full_address || f.properties?.place_formatted || f.properties?.name || '',
    place_id: f.id,
    geometry: {
      location: {
        lat: f.geometry?.coordinates?.[1],
        lng: f.geometry?.coordinates?.[0],
      },
    },
  }))
}

serve(guarded({ fn: 'geocoding', auth: 'optional', dailyLimit: 500, guestDailyLimit: 150 }, async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    let address;
    let placeId;
    let latlng;

    if (req.method === 'POST') {
      const body = await req.json()
      address = body.address
      placeId = body.placeId
      latlng = body.latlng
    } else {
      const url = new URL(req.url)
      address = url.searchParams.get('address')
      placeId = url.searchParams.get('placeId')
      latlng = url.searchParams.get('latlng')
    }

    if (!address && !placeId && !latlng) {
      return new Response(
        JSON.stringify({ error: 'address, placeId or latlng is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let apiUrl: string
    if (latlng) {
      // Reverse geocoding — Mapbox expects longitude/latitude
      const [lat, lng] = String(latlng).split(',').map(Number)
      apiUrl = mapboxUrl(
        `search/geocode/v6/reverse?longitude=${lng}&latitude=${lat}&language=en&types=place&limit=5`
      )
    } else {
      const query = String(address ?? placeId)
      apiUrl = mapboxUrl(
        `search/geocode/v6/forward?q=${encodeURIComponent(query)}&country=in&language=en&limit=5&types=address,place,locality,neighborhood,district,postcode`
      )
    }

    const response = await fetch(apiUrl, { headers: mapboxHeaders() })
    if (!response.ok) throw await providerError(response)
    const data = await response.json()

    return new Response(
      JSON.stringify({ results: toLegacyResults(data.features), status: 'OK' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in geocoding function:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
}));
