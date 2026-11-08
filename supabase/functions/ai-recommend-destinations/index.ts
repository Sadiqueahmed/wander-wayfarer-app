import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.56.0";
import { aiFetch, getAIKey, AI_KEY_MISSING_MESSAGE } from '../_shared/ai.ts';

import { guarded } from "../_shared/guard.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(guarded({ fn: 'ai-recommend-destinations', auth: 'user', dailyLimit: 20 }, async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { preferences = {} } = await req.json();
    // The trip's own stops (from the planner), so ideas fit the route and aren't repeats.
    const names = (v: unknown) =>
      Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).slice(0, 25).map((x: string) => x.slice(0, 80)) : [];
    const route = names(preferences.route);

    const AI_API_KEY = getAIKey();
    if (!AI_API_KEY) throw new Error(AI_KEY_MISSING_MESSAGE);

    // Fetch real destinations from the database
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data: destinations } = await supabase
      .from('destinations')
      .select('name, location, state, category, description, highlights, best_time, entry_fee, rating, discovery_status, biker_friendly')
      .order('rating', { ascending: false })
      .limit(60);

    const destSummary = (destinations || []).map(d =>
      `${d.name} (${d.state}) — ${d.category}, ${d.discovery_status}, rating:${d.rating}, biker:${d.biker_friendly}, best_time:${d.best_time || 'year-round'}, highlights:${(d.highlights || []).join(',')}${d.description ? `, desc:${d.description.slice(0, 80)}` : ''}`
    ).join('\n');

    const systemPrompt = `You are an expert travel advisor for Northeast India. You have access to a real database of destinations. Recommend places from the provided database, prioritizing hidden gems and unexplored spots. Also suggest 2-3 places NOT in the database that are truly off-the-beaten-path in NE India.

DATABASE DESTINATIONS:
${destSummary}

Guidelines:
- Prioritize hidden_gem and off-the-beaten-path places
- Match to user's budget, travel style, and interests
- Include mix of iconic + hidden gems
- For each place, explain WHY it matches the user's preferences
- Include practical tips (best season, permits needed, etc.)`;

    const userPrompt = `Recommend Northeast India destinations for this traveler:

TRAVEL STYLE: ${preferences.travelStyle || 'Not specified'}
BUDGET: ₹${preferences.budget || 'Flexible'}
TRAVELERS: ${preferences.travelers || 1} people
SEASON: ${preferences.season || 'Current season'}
DURATION: ${preferences.duration || 'Flexible'} days
INTERESTS: ${preferences.interests || 'General exploration'}
VEHICLE TYPE: ${preferences.vehicleType || 'Car'}
${route.length ? `ROUTE (in order): ${route.join(' → ')}\nSuggest stops on or a short detour (under ~60 km) from this route, not places across the region, and never a place already on it.` : ''}

Provide 6-8 personalized destination recommendations, prioritizing unexplored Northeast gems.`;

    const aiResponse = await aiFetch({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gemini-3.8-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        tools: [{
          type: "function",
          function: {
            name: "recommend_destinations",
            description: "Provide personalized NE India destination recommendations",
            parameters: {
              type: "object",
              properties: {
                recommendations: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      location: { type: "string" },
                      state: { type: "string" },
                      description: { type: "string" },
                      best_for: { type: "array", items: { type: "string" } },
                      estimated_cost_per_day: { type: "number" },
                      best_time_to_visit: { type: "string" },
                      why_recommended: { type: "string" },
                      match_score: { type: "number", description: "Match percentage (0-100)" },
                      highlights: { type: "array", items: { type: "string" } },
                      discovery_status: { type: "string", description: "iconic, hidden_gem, or off_the_map" },
                      permit_required: { type: "boolean" }
                    },
                    required: ["name", "location", "state", "description", "why_recommended", "match_score"]
                  }
                },
                overall_tips: { type: "array", items: { type: "string" } }
              },
              required: ["recommendations"],
              additionalProperties: false
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "recommend_destinations" } }
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('AI API error:', aiResponse.status, errorText);
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      throw new Error(`AI API error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall || !toolCall.function?.arguments) throw new Error('Invalid AI response format');

    const recommendations = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(recommendations),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    console.error('Error in ai-recommend-destinations:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
}));
