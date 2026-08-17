import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { googleMapsHeaders, googleMapsUrl, providerError } from '../_shared/googleMapsGateway.ts'

serve(async (req) => {
  // Handle CORS preflight requests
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
        { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    const query = latlng
      ? `latlng=${encodeURIComponent(latlng)}`
      : placeId
        ? `place_id=${encodeURIComponent(placeId)}`
        : `address=${encodeURIComponent(address)}`
    const apiUrl = googleMapsUrl(`maps/api/geocode/json?${query}`)

    const response = await fetch(apiUrl, { headers: googleMapsHeaders() })
    if (!response.ok) throw await providerError(response)
    const data = await response.json()

    return new Response(
      JSON.stringify(data),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('Error in geocoding function:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})