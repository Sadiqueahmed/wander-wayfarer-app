import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { mapboxHeaders, mapboxUrl, providerError } from '../_shared/mapboxGateway.ts';

import { guarded } from "../_shared/guard.ts";
serve(guarded({ fn: 'compute-routes', auth: 'user', dailyLimit: 100 }, async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { origin, destination, intermediates } = await req.json();
    if (!origin || !destination || !Number.isFinite(origin.lat) || !Number.isFinite(origin.lng) || !Number.isFinite(destination.lat) || !Number.isFinite(destination.lng)) {
      return new Response(JSON.stringify({ error: 'Valid origin and destination coordinates are required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Mapbox Directions takes at most 25 coordinates: origin + 23 stops + destination.
    if (intermediates != null && (!Array.isArray(intermediates) || intermediates.length > 23)) {
      return new Response(JSON.stringify({ error: 'At most 23 stops between origin and destination' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Mapbox Directions: coordinates are lng,lat pairs separated by ';'
    const waypoints = [origin, ...(intermediates ?? []), destination]
      .filter((wp: any) => Number.isFinite(wp?.lat) && Number.isFinite(wp?.lng))
      .map((wp: any) => `${wp.lng},${wp.lat}`)
      .join(';');

    const response = await fetch(
      mapboxUrl(`directions/v5/mapbox/driving-traffic/${waypoints}?geometries=polyline&overview=full&steps=false&language=en`),
      { headers: mapboxHeaders() }
    );

    if (!response.ok) {
      throw await providerError(response);
    }

    const data = await response.json();
    const route = data.routes?.[0];

    if (!route) {
      throw new Error("No route found");
    }

    return new Response(
      JSON.stringify({
        encodedPolyline: route.geometry,
        distanceKm: Math.round((route.distance / 1000) * 10) / 10,
        durationMinutes: Math.round(route.duration / 60),
        legs: route.legs?.map((leg: any) => ({
          distanceMeters: leg.distance,
          duration: `${Math.round(leg.duration)}s`,
        })),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("compute-routes error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}));
