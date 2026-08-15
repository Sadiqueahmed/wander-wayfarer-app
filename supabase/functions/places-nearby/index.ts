import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { googleMapsHeaders, googleMapsUrl, providerError } from '../_shared/googleMapsGateway.ts'

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    let location, radius, type;
    
    if (req.method === 'POST') {
      const body = await req.json()
      location = body.location
      radius = body.radius || '5000'
      type = body.type
    } else {
      const url = new URL(req.url)
      location = url.searchParams.get('location')
      radius = url.searchParams.get('radius') || '5000'
      type = url.searchParams.get('type')
    }
    
    if (!location) {
      return new Response(
        JSON.stringify({ error: 'Location is required' }),
        { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    const [latitude, longitude] = String(location).split(',').map(Number)
    const parsedRadius = Math.min(Math.max(Number(radius), 100), 50000)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return new Response(JSON.stringify({ error: 'Location must be latitude,longitude' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const response = await fetch(googleMapsUrl('places/v1/places:searchNearby'), {
      method: 'POST',
      headers: googleMapsHeaders({
        'Content-Type': 'application/json',
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.currentOpeningHours',
      }),
      body: JSON.stringify({
        includedTypes: type ? [type] : undefined,
        maxResultCount: 10,
        locationRestriction: { circle: { center: { latitude, longitude }, radius: parsedRadius } },
      }),
    })
    if (!response.ok) throw await providerError(response)
    const payload = await response.json()
    const data = {
      status: 'OK',
      results: (payload.places ?? []).map((place: any) => ({
        place_id: place.id,
        name: place.displayName?.text ?? '',
        vicinity: place.formattedAddress ?? '',
        geometry: { location: { lat: place.location?.latitude, lng: place.location?.longitude } },
        rating: place.rating,
        opening_hours: { open_now: place.currentOpeningHours?.openNow },
      })),
    }

    return new Response(
      JSON.stringify(data),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Error in places-nearby function:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})