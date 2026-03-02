import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

// Predefined NE India routes to check traffic for
const NE_ROUTES = [
  { id: 'sela-pass', name: 'Sela Pass', origin: '27.1127,92.1015', destination: '27.5856,91.8622', via: 'Sela Pass' },
  { id: 'shillong-bypass', name: 'Shillong Bypass', origin: '25.5788,91.8933', destination: '25.6676,91.8854', via: 'Shillong Bypass' },
  { id: 'nathu-la', name: 'Nathu La Road', origin: '27.3389,88.6065', destination: '27.3867,88.8296', via: 'Nathu La' },
  { id: 'kaziranga-nh37', name: 'NH-37 Kaziranga', origin: '26.5775,93.1712', destination: '26.6600,93.5500', via: 'Kaziranga' },
  { id: 'imphal-jiribam', name: 'Imphal–Jiribam Rd', origin: '24.7955,93.9490', destination: '24.7940,93.1200', via: 'NH-37' },
  { id: 'tawang-highway', name: 'Tawang Highway', origin: '27.1127,92.1015', destination: '27.5856,91.8622', via: 'Tawang' },
]

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const googleMapsApiKey = Deno.env.get('GOOGLE_MAPS_API_KEY')
    if (!googleMapsApiKey) {
      return new Response(
        JSON.stringify({ error: 'Google Maps API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let routeIds: string[] | undefined
    if (req.method === 'POST') {
      const body = await req.json()
      routeIds = body.routeIds
    }

    const routesToCheck = routeIds
      ? NE_ROUTES.filter(r => routeIds!.includes(r.id))
      : NE_ROUTES

    // Fetch traffic data for all routes in parallel
    const results = await Promise.allSettled(
      routesToCheck.map(async (route) => {
        const apiUrl = `https://maps.googleapis.com/maps/api/directions/json?origin=${route.origin}&destination=${route.destination}&departure_time=now&traffic_model=best_guess&key=${googleMapsApiKey}`
        
        const response = await fetch(apiUrl)
        const data = await response.json()

        if (data.status !== 'OK' || !data.routes?.[0]?.legs?.[0]) {
          return {
            id: route.id,
            name: route.name,
            status: 'unknown' as const,
            statusText: 'Unable to fetch traffic data',
            trafficDuration: null,
            normalDuration: null,
            distance: null,
          }
        }

        const leg = data.routes[0].legs[0]
        const normalDuration = leg.duration?.value || 0 // seconds
        const trafficDuration = leg.duration_in_traffic?.value || normalDuration
        const distance = leg.distance?.text || ''

        // Determine status based on traffic delay ratio
        const delayRatio = trafficDuration / Math.max(normalDuration, 1)
        let status: 'clear' | 'caution' | 'restricted'
        let statusText: string

        if (delayRatio <= 1.15) {
          status = 'clear'
          statusText = `Normal traffic — ${leg.duration_in_traffic?.text || leg.duration?.text}`
        } else if (delayRatio <= 1.5) {
          status = 'caution'
          const delayMin = Math.round((trafficDuration - normalDuration) / 60)
          statusText = `Moderate traffic — ${delayMin}min delay`
        } else {
          status = 'restricted'
          const delayMin = Math.round((trafficDuration - normalDuration) / 60)
          statusText = `Heavy traffic/congestion — ${delayMin}min delay`
        }

        // Check for warnings in the route
        const warnings = data.routes[0].warnings || []
        if (warnings.length > 0) {
          statusText += ` | ⚠️ ${warnings[0]}`
        }

        return {
          id: route.id,
          name: route.name,
          status,
          statusText,
          trafficDuration: leg.duration_in_traffic?.text,
          normalDuration: leg.duration?.text,
          distance,
          location: `${leg.start_address?.split(',').slice(-2).join(',').trim() || ''}`,
        }
      })
    )

    const trafficData = results.map((r, i) => {
      if (r.status === 'fulfilled') return r.value
      return {
        id: routesToCheck[i].id,
        name: routesToCheck[i].name,
        status: 'unknown',
        statusText: 'Failed to fetch traffic data',
        trafficDuration: null,
        normalDuration: null,
        distance: null,
      }
    })

    return new Response(
      JSON.stringify({ success: true, data: trafficData, updatedAt: new Date().toISOString() }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error fetching traffic data:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
