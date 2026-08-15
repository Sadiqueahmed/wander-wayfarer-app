import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { googleMapsHeaders, googleMapsUrl, providerError } from '../_shared/googleMapsGateway.ts';

serve(async (req) => {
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

    const body: any = {
      origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
      destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } },
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_AWARE",
      computeAlternativeRoutes: false,
      polylineEncoding: "ENCODED_POLYLINE",
    };

    if (intermediates && intermediates.length > 0) {
      body.intermediates = intermediates.map((wp: any) => ({
        location: { latLng: { latitude: wp.lat, longitude: wp.lng } },
      }));
    }

    const fieldMask = "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.legs";

    const response = await fetch(
      googleMapsUrl('routes/directions/v2:computeRoutes'),
      {
        method: "POST",
        headers: googleMapsHeaders({
          "Content-Type": "application/json",
          "X-Goog-FieldMask": fieldMask,
        }),
        body: JSON.stringify(body),
      }
    );

    if (!response.ok) {
      throw await providerError(response);
    }

    const data = await response.json();
    const route = data.routes?.[0];

    if (!route) {
      throw new Error("No route found");
    }

    const distanceKm = (route.distanceMeters || 0) / 1000;
    const durationMinutes = parseInt(route.duration?.replace("s", "") || "0") / 60;

    return new Response(
      JSON.stringify({
        encodedPolyline: route.polyline?.encodedPolyline,
        distanceKm: Math.round(distanceKm * 10) / 10,
        durationMinutes: Math.round(durationMinutes),
        legs: route.legs?.map((leg: any) => ({
          distanceMeters: leg.distanceMeters,
          duration: leg.duration,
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
});
