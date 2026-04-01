import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    let address;
    let placeId;
    
    if (req.method === 'POST') {
      const body = await req.json()
      address = body.address
      placeId = body.placeId
    } else {
      const url = new URL(req.url)
      address = url.searchParams.get('address')
      placeId = url.searchParams.get('placeId')
    }
    
    if (!address && !placeId) {
      return new Response(
        JSON.stringify({ error: 'Address or placeId is required' }),
        { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Get Google Maps API key from environment
    const googleMapsApiKey = Deno.env.get('GOOGLE_MAPS_API_KEY')
    if (!googleMapsApiKey) {
      return new Response(
        JSON.stringify({ error: 'Google Maps API key not configured' }),
        { 
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Build the Google Geocoding API URL
    const query = placeId
      ? `place_id=${encodeURIComponent(placeId)}`
      : `address=${encodeURIComponent(address)}`
    const apiUrl = `https://maps.googleapis.com/maps/api/geocode/json?${query}&key=${googleMapsApiKey}`

    const response = await fetch(apiUrl)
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
      JSON.stringify({ error: 'Internal server error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})