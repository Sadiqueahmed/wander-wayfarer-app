import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { googleMapsHeaders, googleMapsUrl, providerError } from '../_shared/googleMapsGateway.ts'

// Predefined NE India routes to check traffic for
const NE_ROUTES = [
  { id: 'sela-pass', name: 'Sela Pass', origin: '27.1127,92.1015', destination: '27.5856,91.8622', via: 'Sela Pass' },
  { id: 'shillong-bypass', name: 'Shillong Bypass', origin: '25.5788,91.8933', destination: '25.6676,91.8854', via: 'Shillong Bypass' },
  { id: 'nathu-la', name: 'Nathu La Road', origin: '27.3389,88.6065', destination: '27.3867,88.8296', via: 'Nathu La' },
  { id: 'kaziranga-nh37', name: 'NH-37 Kaziranga', origin: '26.5775,93.1712', destination: '26.6600,93.5500', via: 'Kaziranga' },
  { id: 'imphal-jiribam', name: 'Imphal–Jiribam Rd', origin: '24.7955,93.9490', destination: '24.7940,93.1200', via: 'NH-37' },
  { id: 'tawang-highway', name: 'Tawang Highway', origin: '27.1127,92.1015', destination: '27.5856,91.8622', via: 'Tawang' },
]

// Major NE highways for infrastructure health tab
const NE_HIGHWAYS = [
  { id: 'nh-15', name: 'NH-15 (Old NH-37)', from: 'Guwahati', to: 'Imphal', origin: '26.1445,91.7362', destination: '24.8170,93.9368', recommendation: 'Drive — 12-14 hrs. Rental car recommended with buffer day.' },
  { id: 'nh-13', name: 'NH-13 (Bomdila–Tawang)', from: 'Tezpur', to: 'Tawang', origin: '26.6338,92.7837', destination: '27.5856,91.8622', recommendation: 'Drive only Oct–May. Fly to Tezpur/Guwahati, then drive 2 days.' },
  { id: 'nh-6', name: 'NH-6 (Shillong Road)', from: 'Guwahati', to: 'Shillong', origin: '26.1445,91.7362', destination: '25.5788,91.8933', recommendation: 'Drive — 2.5 hrs easy drive. Rental car ideal. Shared taxis available.' },
  { id: 'nh-44', name: 'NH-44 (Silchar Road)', from: 'Shillong', to: 'Silchar', origin: '25.5788,91.8933', destination: '24.8333,92.7789', recommendation: 'Consider flying Guwahati–Silchar. Drive adds 10+ hrs with delays.' },
  { id: 'nh-29', name: 'NH-29 (Kohima Road)', from: 'Dimapur', to: 'Kohima', origin: '25.9065,93.7247', destination: '25.6747,94.1086', recommendation: 'Drive — 3 hrs from Dimapur. Train to Dimapur, then drive up.' },
  { id: 'nh-10', name: 'NH-10 (Gangtok Road)', from: 'Siliguri', to: 'Gangtok', origin: '26.7271,88.3953', destination: '27.3389,88.6065', recommendation: 'Drive — 4.5 hrs. Shared jeeps frequent. Helicopter service available.' },
]

function classifyTraffic(normalDuration: number, trafficDuration: number, warnings: string[]) {
  const delayRatio = trafficDuration / Math.max(normalDuration, 1)
  let status: 'clear' | 'caution' | 'restricted'
  let statusText: string

  if (delayRatio <= 1.15) {
    status = 'clear'
    const mins = Math.round(trafficDuration / 60)
    statusText = `Normal traffic — ~${mins} min`
  } else if (delayRatio <= 1.5) {
    status = 'caution'
    const delayMin = Math.round((trafficDuration - normalDuration) / 60)
    statusText = `Moderate traffic — ${delayMin}min delay`
  } else {
    status = 'restricted'
    const delayMin = Math.round((trafficDuration - normalDuration) / 60)
    statusText = `Heavy traffic/congestion — ${delayMin}min delay`
  }

  if (warnings.length > 0) {
    statusText += ` | ⚠️ ${warnings[0]}`
  }

  return { status, statusText }
}

function parseSeconds(value?: string) {
  return Number.parseInt(String(value ?? '0').replace('s', ''), 10) || 0
}

function formatDuration(seconds: number) {
  if (!seconds) return ''
  const hours = Math.floor(seconds / 3600)
  const mins = Math.round((seconds % 3600) / 60)
  return hours > 0 ? `${hours} hr ${mins} min` : `${mins} min`
}

function toLatLng(coords: string) {
  const [latitude, longitude] = coords.split(',').map(Number)
  return { location: { latLng: { latitude, longitude } } }
}

async function fetchRouteTraffic(route: { id: string; name: string; origin: string; destination: string }) {
  const unknown = {
    id: route.id,
    name: route.name,
    status: 'unknown' as const,
    statusText: 'Unable to fetch traffic data',
    trafficDuration: null,
    normalDuration: null,
    distance: null,
  }

  const response = await fetch(googleMapsUrl('routes/directions/v2:computeRoutes'), {
    method: 'POST',
    headers: googleMapsHeaders({
      'Content-Type': 'application/json',
      'X-Goog-FieldMask': 'routes.duration,routes.staticDuration,routes.distanceMeters,routes.warnings',
    }),
    body: JSON.stringify({
      origin: toLatLng(route.origin),
      destination: toLatLng(route.destination),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_AWARE',
    }),
  })

  if (!response.ok) throw await providerError(response)
  const data = await response.json()
  const best = data.routes?.[0]
  if (!best) return unknown

  const normalDuration = parseSeconds(best.staticDuration) || parseSeconds(best.duration)
  const trafficDuration = parseSeconds(best.duration) || normalDuration
  const { status, statusText } = classifyTraffic(normalDuration, trafficDuration, best.warnings ?? [])

  return {
    id: route.id,
    name: route.name,
    status,
    statusText,
    trafficDuration: formatDuration(trafficDuration),
    normalDuration: formatDuration(normalDuration),
    distance: best.distanceMeters ? `${Math.round(best.distanceMeters / 100) / 10} km` : '',
    location: '',
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    let routeIds: string[] | undefined
    let includeHighways = false
    if (req.method === 'POST') {
      const body = await req.json()
      routeIds = body.routeIds
      includeHighways = body.includeHighways === true
    }

    const routesToCheck = routeIds
      ? NE_ROUTES.filter(r => routeIds!.includes(r.id))
      : NE_ROUTES

    // Fetch route traffic
    const routeResults = await Promise.allSettled(
      routesToCheck.map(route => fetchRouteTraffic(route))
    )

    const trafficData = routeResults.map((r, i) => {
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

    // Fetch highway infrastructure data if requested
    let highways = null
    if (includeHighways) {
      const hwResults = await Promise.allSettled(
        NE_HIGHWAYS.map(hw => fetchRouteTraffic(hw))
      )

      highways = hwResults.map((r, i) => {
        const hw = NE_HIGHWAYS[i]
        const base = { id: hw.id, name: hw.name, from: hw.from, to: hw.to, recommendation: hw.recommendation }
        if (r.status === 'fulfilled') {
          return { ...base, ...r.value }
        }
        return { ...base, status: 'unknown', statusText: 'Failed to fetch data', trafficDuration: null, normalDuration: null, distance: null }
      })
    }

    return new Response(
      JSON.stringify({ success: true, data: trafficData, highways, updatedAt: new Date().toISOString() }),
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
