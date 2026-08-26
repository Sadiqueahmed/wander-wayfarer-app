import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const MODEL = 'openai/gpt-5.6-sol';

interface Waypoint {
  id: string;
  name: string;
  address?: string;
  type?: string;
}

const timeBlock = {
  type: 'object',
  additionalProperties: false,
  required: ['activity', 'time', 'cost'],
  properties: {
    activity: { type: 'string' },
    time: { type: 'string', description: 'e.g. "07:30 - 10:00"' },
    cost: { type: ['number', 'null'], description: 'Estimated cost in INR, null if free' },
  },
};

const suggestionBlock = {
  type: 'object',
  additionalProperties: false,
  required: ['suggestion', 'estimated_cost'],
  properties: {
    suggestion: { type: 'string' },
    estimated_cost: { type: ['number', 'null'] },
  },
};

const ITINERARY_TOOL = {
  type: 'function',
  name: 'create_itinerary',
  description: 'Generate a detailed, practical day-by-day travel itinerary',
  strict: true,
  parameters: {
    type: 'object',
    additionalProperties: false,
    required: ['days', 'total_estimated_cost', 'tips'],
    properties: {
      days: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: [
            'day_number',
            'date',
            'location',
            'pace',
            'drive_distance_km',
            'drive_time_hours',
            'morning',
            'afternoon',
            'evening',
            'food',
            'accommodation',
            'road_note',
            'permit_note',
            'fuel_note',
            'connectivity_note',
            'warning',
            'daily_total',
            'notes',
          ],
          properties: {
            day_number: { type: 'number' },
            date: { type: 'string' },
            location: { type: 'string' },
            pace: { type: 'string', enum: ['easy', 'moderate', 'hard'] },
            drive_distance_km: { type: ['number', 'null'] },
            drive_time_hours: { type: ['number', 'null'] },
            morning: timeBlock,
            afternoon: timeBlock,
            evening: timeBlock,
            food: suggestionBlock,
            accommodation: suggestionBlock,
            road_note: { type: 'string', description: 'Road/terrain condition advice for this leg' },
            permit_note: { type: ['string', 'null'], description: 'Permit or checkpoint reminder, null if none' },
            fuel_note: { type: ['string', 'null'], description: 'Where to refuel and the next fuel gap' },
            connectivity_note: { type: ['string', 'null'], description: 'Mobile network / ATM availability warning' },
            warning: { type: ['string', 'null'], description: 'Safety warning, e.g. sunset driving or long day' },
            daily_total: { type: ['number', 'null'] },
            notes: { type: 'string' },
          },
        },
      },
      total_estimated_cost: { type: 'number' },
      tips: { type: 'array', items: { type: 'string' } },
    },
  },
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { waypoints, tripData, routeData } = await req.json();

    if (!waypoints || waypoints.length < 2) {
      return new Response(
        JSON.stringify({ error: 'At least 2 waypoints required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const waypointsList = waypoints.map((wp: Waypoint, idx: number) =>
      `${idx + 1}. ${wp.name}${wp.address ? ` (${wp.address})` : ''}`
    ).join('\n');

    const legLines = Array.isArray(routeData?.legs) && routeData.legs.length
      ? routeData.legs
          .map((leg: any, i: number) =>
            `Leg ${i + 1}: ${leg.from || '?'} → ${leg.to || '?'} — ${Math.round(leg.distanceKm || 0)} km, ${(
              (leg.durationMin || 0) / 60
            ).toFixed(1)}h`)
          .join('\n')
      : 'Leg breakdown not available.';

    const instructions = `You are an expert Northeast India road-trip planner. Build itineraries that a real traveller can follow without surprises.

Hard rules:
- Use the REAL route distances given below. Never invent driving distances.
- On hill/mountain roads assume 25-35 km/h average and add a 1.5x time buffer. Cap mountain driving at roughly 250 km per day, plains at 400 km.
- Never schedule driving after sunset on hill roads; flag it in "warning" if a day risks it.
- Call out ILP/permits (Arunachal Pradesh, Nagaland, Mizoram, Manipur), army checkpoints, fuel gaps, ATM and mobile-network dead zones, and monsoon landslide risk.
- Give named, specific places and realistic ₹ costs. Do not pad with generic filler.
- Set "pace" honestly: "hard" for long or high-altitude driving days, "easy" for rest/local days.
- Distribute the days across the actual trip dates given.`;

    const userPrompt = `Create a detailed itinerary for this trip:

DESTINATIONS
${waypointsList}

REAL ROUTE DATA
Total: ${routeData?.distanceKm ? `${Math.round(routeData.distanceKm)} km` : 'unknown'}${
      routeData?.durationMin ? `, ${(routeData.durationMin / 60).toFixed(1)}h raw driving` : ''
    }${routeData?.isHillRoute ? ' — HILL ROUTE, apply the 1.5x buffer' : ''}
${legLines}

TRIP DETAILS
- Dates: ${tripData?.start_date || 'not set'} to ${tripData?.end_date || 'not set'}
- Budget: ₹${tripData?.budget || 'not specified'}
- Travellers: ${tripData?.travelers || 1}
- Vehicle: ${tripData?.vehicle_type || 'not specified'} (${tripData?.fuel_type || 'fuel unknown'}, ${
      tripData?.mileage || '?'
    } km/l)

Produce a day-by-day plan with morning/afternoon/evening activities, food and stay suggestions with costs, and the practical road, permit, fuel, connectivity and warning notes for each day. Call the create_itinerary tool.`;

    console.log('Streaming itinerary from Lovable AI gateway');

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Lovable-API-Key': LOVABLE_API_KEY,
        'X-Lovable-AIG-SDK': 'fetch',
      },
      body: JSON.stringify({
        model: MODEL,
        instructions,
        input: [{ role: 'user', content: [{ type: 'input_text', text: userPrompt }] }],
        stream: true,
        store: false,
        reasoning: { effort: 'low', summary: 'auto' },
        tools: [ITINERARY_TOOL],
        tool_choice: { type: 'function', name: 'create_itinerary' },
      }),
    });

    if (!aiResponse.ok || !aiResponse.body) {
      const errorText = await aiResponse.text().catch(() => '');
      console.error('AI API error:', aiResponse.status, errorText);

      const message =
        aiResponse.status === 429
          ? 'Rate limit exceeded. Please try again shortly.'
          : aiResponse.status === 402
          ? 'AI credits exhausted. Please add credits to the Lovable workspace.'
          : aiResponse.status === 403
          ? 'AI access is blocked for this workspace.'
          : `AI API error: ${aiResponse.status}`;

      return new Response(JSON.stringify({ error: message }), {
        status: aiResponse.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(aiResponse.body, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Error in ai-itinerary function:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error occurred' 
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
