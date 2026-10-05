import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const MODEL = 'openai/gpt-5.6-sol';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTION_TOOL = {
  type: 'function',
  name: 'suggest_changes',
  description:
    'Emit concrete, actionable changes to the traveller\'s plan so the app can render them as one-click action cards. Call this whenever your answer proposes adding a stop, splitting a driving day, swapping an activity, or flagging a risk.',
  strict: true,
  parameters: {
    type: 'object',
    additionalProperties: false,
    required: ['suggestions'],
    properties: {
      suggestions: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['kind', 'title', 'reason', 'place_name', 'day_number'],
          properties: {
            kind: { type: 'string', enum: ['add_stop', 'split_day', 'replace_activity', 'warn'] },
            title: { type: 'string', description: 'Short label for the action card' },
            reason: { type: 'string', description: 'One or two sentences explaining why' },
            place_name: {
              type: ['string', 'null'],
              description: 'For add_stop: the exact searchable place name, e.g. "Dirang, Arunachal Pradesh, India". Null otherwise.',
            },
            day_number: {
              type: ['number', 'null'],
              description: 'For split_day / replace_activity: the day number it applies to. Null otherwise.',
            },
          },
        },
      },
    },
  },
};

function buildContext(ctx: any): string {
  if (!ctx) return 'No trip context available yet.';
  const wps = Array.isArray(ctx.waypoints) ? ctx.waypoints : [];
  const stops = wps
    .map((wp: any, i: number) =>
      `${i + 1}. [${wp.type || 'waypoint'}] ${wp.name}${wp.address ? ` — ${wp.address}` : ''}${
        wp.lat && wp.lng ? ` (${Number(wp.lat).toFixed(4)}, ${Number(wp.lng).toFixed(4)})` : ' (coordinates not set)'
      }`)
    .join('\n') || 'No stops added yet.';

  const days = Array.isArray(ctx.dayPlans) ? ctx.dayPlans : [];
  const dayLines = days
    .map((d: any, i: number) => {
      const items = (d.items || [])
        .map((it: any) => `${it.type}: ${it.title}${it.time ? ` @ ${it.time}` : ''}`)
        .join('; ');
      return `Day ${i + 1}${d.date ? ` (${d.date})` : ''} — ${Math.round(d.summary?.distanceKm || 0)} km, ${Math.round(
        (d.summary?.durationMin || 0) / 60,
      )}h: ${items || 'empty'}`;
    })
    .join('\n');

  return `CURRENT TRIP
Title: ${ctx.title || 'Untitled trip'}
Dates: ${ctx.start_date || 'not set'} to ${ctx.end_date || 'not set'}
Travellers: ${ctx.travelers ?? 'unknown'}
Budget: ₹${ctx.budget ?? 'not set'}
Vehicle: ${ctx.vehicle_type || 'unknown'} (${ctx.fuel_type || 'fuel unknown'}, ${ctx.mileage ?? '?'} km/l)
Route: ${ctx.total_distance ? `${Math.round(ctx.total_distance)} km` : 'not calculated'}${
    ctx.total_duration ? `, ${Math.round(ctx.total_duration / 60)}h driving` : ''
  }${ctx.is_hill_route ? ' — HILL/MOUNTAIN route, apply a 1.5x time buffer' : ''}
Permit states detected: ${(ctx.permit_states || []).join(', ') || 'none'}

STOPS
${stops}

${dayLines ? `CURRENT DAY PLANS\n${dayLines}` : 'No day plans built yet.'}`;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, tripContext } = await req.json();

    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response(JSON.stringify({ error: 'messages are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: 'AI is not configured (missing LOVABLE_API_KEY).' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const instructions = `You are TripWeave Co-Pilot, a road-trip planning expert for Northeast India (Assam, Meghalaya, Arunachal Pradesh, Nagaland, Manipur, Mizoram, Tripura, Sikkim).

Be practical and specific, never generic. Every answer should be usable on the road:
- Respect real driving realities: hill roads average 25-35 km/h, never plan more than ~250 km/day in the mountains, and never plan driving after sunset on hill roads.
- Mention permits (ILP for Arunachal/Nagaland/Mizoram/Manipur), checkpoints, fuel gaps, ATM/network dead zones, and monsoon landslide risk when relevant.
- Give named places, rough costs in ₹, and realistic timings.
- Keep answers tight: short paragraphs or bullets, no filler, no restating the whole trip back.
- If the plan is unrealistic, say so plainly and propose the fix.

When your answer proposes a concrete change (a new stop, splitting a long day, swapping an activity, or a risk to flag), ALSO call the suggest_changes tool with those items so the app can render one-click actions. Always write the normal text answer as well.

${buildContext(tripContext)}`;

    const input = (messages as ChatMessage[]).slice(-20).map((m) => ({
      role: m.role,
      content: [{ type: m.role === 'assistant' ? 'output_text' : 'input_text', text: String(m.content ?? '') }],
    }));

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
        input,
        stream: true,
        store: false,
        reasoning: { effort: 'low', summary: 'auto' },
        tools: [SUGGESTION_TOOL],
      }),
    });

    if (!aiResponse.ok || !aiResponse.body) {
      const errorText = await aiResponse.text().catch(() => '');
      console.error('AI gateway error:', aiResponse.status, errorText);
      const message =
        aiResponse.status === 429
          ? 'Too many requests right now. Please wait a moment and try again.'
          : aiResponse.status === 402
          ? 'AI credits exhausted. Please add credits to the Lovable workspace.'
          : aiResponse.status === 403
          ? 'AI access is blocked for this workspace.'
          : `AI request failed (${aiResponse.status}).`;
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
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Error in ai-copilot:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error occurred' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
