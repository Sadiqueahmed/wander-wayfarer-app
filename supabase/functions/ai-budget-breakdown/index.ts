import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { aiFetch, getAIKey, AI_KEY_MISSING_MESSAGE } from '../_shared/ai.ts';

import { guarded } from "../_shared/guard.ts";
interface Waypoint {
  id: string;
  name: string;
  address?: string;
}

/**
 * RR3b: tolls worked out by the app from the booths on the route (NHAI fees).
 * The AI is told to use this figure, and the reply is fixed up to match, so
 * the budget never carries a guessed toll number. Bad input = no tolls.
 */
interface RouteTolls { total: number; count: number; bike: boolean }
function readTolls(t: unknown): RouteTolls | null {
  if (!t || typeof t !== 'object') return null;
  const { total, count, bike } = t as Record<string, unknown>;
  if (typeof total !== 'number' || typeof count !== 'number') return null;
  if (!Number.isFinite(total) || total < 0 || total > 200000) return null;
  if (!Number.isInteger(count) || count < 0 || count > 1000) return null;
  return { total: Math.round(total), count, bike: bike === true };
}

serve(guarded({ fn: 'ai-budget-breakdown', auth: 'user', dailyLimit: 20 }, async (req) => {
  try {
    const { waypoints, tripData } = await req.json();
    
    if (!waypoints || waypoints.length < 1) {
      return new Response(
        JSON.stringify({ error: 'At least 1 waypoint required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const AI_API_KEY = getAIKey();
    if (!AI_API_KEY) {
      throw new Error(AI_KEY_MISSING_MESSAGE);
    }

    const tolls = readTolls(tripData?.tolls);
    const tollsLine = !tolls
      ? '- Tolls: Unknown'
      : tolls.bike
        ? `- Tolls: ₹0 (two-wheelers don't pay at NHAI plazas; ${tolls.count} plazas on the route)`
        : `- Tolls: ₹${tolls.total} across ${tolls.count} toll plazas (worked out from the route with NHAI fees; use exactly this figure for the tolls category)`;

    const waypointsList = waypoints.map((wp: Waypoint, idx: number) => 
      `${idx + 1}. ${wp.name}`
    ).join('\n');

    const systemPrompt = `You are a financial expert specializing in travel budgeting. Provide realistic, detailed budget breakdowns for road trips in Northeast India, in Indian rupees (₹). Consider:
- Accommodation costs (homestays, guesthouses, hotels)
- Food and dining expenses
- Fuel costs based on vehicle type and distance
- Road tolls (when the trip details give a figure, use it as is)
- Activity and attraction fees
- Miscellaneous expenses
- Regional price variations`;

    const userPrompt = `Create a detailed budget breakdown for this trip:

DESTINATIONS:
${waypointsList}

TRIP DETAILS:
- Duration: ${tripData.start_date} to ${tripData.end_date}
- Total Budget: ${tripData.budget ? `₹${tripData.budget}` : 'Not specified'}
- Travelers: ${tripData.travelers || 1} people
- Vehicle: ${tripData.vehicle_type || 'Not specified'}
- Fuel Type: ${tripData.fuel_type || 'Petrol'}
- Estimated Distance: ${tripData.total_distance ? `${Math.round(tripData.total_distance)} km` : 'Unknown'}
- Vehicle Mileage: ${tripData.mileage ? `${tripData.mileage} km/l` : 'Unknown'}
${tollsLine}

Provide a comprehensive budget breakdown with realistic estimates.`;

    console.log('Calling AI for budget breakdown...');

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
            name: "create_budget_breakdown",
            description: "Generate detailed travel budget breakdown",
            parameters: {
              type: "object",
              properties: {
                categories: {
                  type: "object",
                  properties: {
                    accommodation: {
                      type: "object",
                      properties: {
                        total: { type: "number" },
                        per_night: { type: "number" },
                        nights: { type: "number" },
                        breakdown: {
                          type: "array",
                          items: {
                            type: "object",
                            properties: {
                              location: { type: "string" },
                              type: { type: "string" },
                              cost: { type: "number" },
                              nights: { type: "number" }
                            }
                          }
                        }
                      }
                    },
                    food: {
                      type: "object",
                      properties: {
                        total: { type: "number" },
                        per_day: { type: "number" },
                        breakdown: {
                          type: "object",
                          properties: {
                            groceries: { type: "number" },
                            restaurants: { type: "number" },
                            snacks: { type: "number" }
                          }
                        }
                      }
                    },
                    fuel: {
                      type: "object",
                      properties: {
                        total: { type: "number" },
                        estimated_gallons: { type: "number" },
                        price_per_gallon: { type: "number" },
                        total_miles: { type: "number" }
                      }
                    },
                    tolls: {
                      type: "object",
                      properties: {
                        total: { type: "number" },
                        plazas: { type: "number" }
                      }
                    },
                    activities: {
                      type: "object",
                      properties: {
                        total: { type: "number" },
                        breakdown: {
                          type: "array",
                          items: {
                            type: "object",
                            properties: {
                              activity: { type: "string" },
                              location: { type: "string" },
                              cost: { type: "number" }
                            }
                          }
                        }
                      }
                    },
                    miscellaneous: {
                      type: "object",
                      properties: {
                        total: { type: "number" },
                        items: {
                          type: "array",
                          items: {
                            type: "object",
                            properties: {
                              item: { type: "string" },
                              cost: { type: "number" }
                            }
                          }
                        }
                      }
                    }
                  }
                },
                total_estimated_cost: { type: "number" },
                budget_status: {
                  type: "object",
                  properties: {
                    over_budget: { type: "boolean" },
                    difference: { type: "number" },
                    recommendations: {
                      type: "array",
                      items: { type: "string" }
                    }
                  }
                },
                savings_tips: {
                  type: "array",
                  items: { type: "string" }
                }
              },
              required: ["categories", "total_estimated_cost"],
              additionalProperties: false
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "create_budget_breakdown" } }
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('AI API error:', aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI API error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    console.log('AI budget breakdown generated successfully');

    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall || !toolCall.function?.arguments) {
      throw new Error('Invalid AI response format');
    }

    const budgetBreakdown = JSON.parse(toolCall.function.arguments);

    // The app's toll figure wins over whatever the AI wrote, total included.
    if (tolls && budgetBreakdown?.categories && typeof budgetBreakdown.categories === 'object') {
      const aiTolls = Number(budgetBreakdown.categories.tolls?.total) || 0;
      budgetBreakdown.categories.tolls = { total: tolls.total, plazas: tolls.count };
      if (typeof budgetBreakdown.total_estimated_cost === 'number') {
        budgetBreakdown.total_estimated_cost = Math.max(0, Math.round(budgetBreakdown.total_estimated_cost - aiTolls + tolls.total));
      }
    }

    return new Response(
      JSON.stringify(budgetBreakdown),
      { 
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      }
    );

  } catch (error) {
    console.error('Error in ai-budget-breakdown function:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error occurred' 
      }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}));
