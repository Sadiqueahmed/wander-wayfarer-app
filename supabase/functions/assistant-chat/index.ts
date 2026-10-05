// TripWeave Guide — retrieval-augmented assistant.
// Embeds the traveller's question, retrieves the closest knowledge-base chunks,
// adds the signed-in traveller's own trips, and streams a grounded answer.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Expose-Headers': 'X-TW-Sources',
};

const CHAT_MODEL = 'openai/gpt-6-astra';
const EMBEDDING_MODEL = 'google/gemini-embedding-2';
const MATCH_COUNT = 8;

interface ChatMessage { role: 'user' | 'assistant'; content: string }

const NAVIGATE_TOOL = {
  type: 'function',
  name: 'open_page',
  description:
    'Offer the traveller a one-tap link to the page in TripWeave that does what they asked about. Call this whenever your answer points at a specific page.',
  strict: true,
  parameters: {
    type: 'object',
    additionalProperties: false,
    required: ['path', 'label'],
    properties: {
      path: { type: 'string', description: 'In-app path, e.g. "/plan" or "/northeast#ilp-gates".' },
      label: { type: 'string', description: 'Short button label, e.g. "Open Plan Trip".' },
    },
  },
};

async function embedQuery(text: string, apiKey: string): Promise<number[]> {
  const res = await fetch('https://ai.gateway.lovable.dev/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Lovable-API-Key': apiKey,
      'X-Lovable-AIG-SDK': 'fetch',
    },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input: text }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Embedding failed (${res.status}): ${body}`);
  }
  const json = await res.json();
  const vector = json?.data?.[0]?.embedding;
  if (!Array.isArray(vector)) throw new Error('Embedding response was empty');
  return vector;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const fail = (status: number, error: string) =>
    new Response(JSON.stringify({ error }), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  try {
    const { messages, currentPath } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) return fail(400, 'messages are required');

    const lovableKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableKey) return fail(500, 'AI is not configured (missing LOVABLE_API_KEY).');

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(supabaseUrl, serviceKey);

    const history = (messages as ChatMessage[]).slice(-12);
    const question = [...history].reverse().find((m) => m.role === 'user')?.content?.slice(0, 2000) || '';
    if (!question.trim()) return fail(400, 'A question is required');

    // ---- Retrieval -------------------------------------------------------
    let matches: any[] = [];
    try {
      const embedding = await embedQuery(question, lovableKey);
      const { data, error } = await admin.rpc('match_kb_chunks', {
        query_embedding: JSON.stringify(embedding),
        match_count: MATCH_COUNT,
        min_similarity: 0.15,
      });
      if (error) console.error('match_kb_chunks error:', error.message);
      matches = data ?? [];
    } catch (retrievalError) {
      console.error('Retrieval failed:', retrievalError);
    }

    const knowledge = matches.length
      ? matches
          .map((m: any, i: number) => `[${i + 1}] ${m.title}${m.url ? ` (${m.url})` : ''}\n${m.content}`)
          .join('\n\n')
      : 'No indexed help content matched this question.';

    const sources = Array.from(
      new Map(
        matches.map((m: any) => [
          `${m.title}|${m.url ?? ''}`,
          { title: m.title, url: m.url, kind: m.source_kind },
        ]),
      ).values(),
    ).slice(0, 5);

    // ---- Personal trip context (RLS-scoped to the caller) ----------------
    let tripContext = 'The traveller is not signed in, so their own trips are not available.';
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (token) {
      const { data: userData } = await admin.auth.getUser(token);
      const userId = userData?.user?.id;
      if (userId) {
        const { data: trips } = await admin
          .from('trips')
          .select('title, start_location, end_location, start_date, end_date, status, total_distance, travelers, budget, vehicle_type')
          .eq('user_id', userId)
          .order('updated_at', { ascending: false })
          .limit(8);

        tripContext = trips?.length
          ? `The signed-in traveller's own saved trips:\n${trips
              .map(
                (t: any) =>
                  `- "${t.title}": ${t.start_location} → ${t.end_location}, ${t.start_date || 'no start date'} to ${
                    t.end_date || 'no end date'
                  }, ${t.status || 'planned'}${t.total_distance ? `, ${Math.round(t.total_distance)} km` : ''}${
                    t.travelers ? `, ${t.travelers} travellers` : ''
                  }${t.budget ? `, budget ₹${t.budget}` : ''}${t.vehicle_type ? `, ${t.vehicle_type}` : ''}`,
              )
              .join('\n')}`
          : 'The traveller is signed in but has not saved any trips yet.';
      }
    }

    const instructions = `You are TripWeave Guide, the in-app assistant for TripWeave — a road-trip planner for Northeast India.

Your job is to help the traveller use the app and plan real trips in the region.

Rules:
- Answer from the KNOWLEDGE below whenever it covers the question, and describe the app exactly as the knowledge says. Never invent buttons, pages or features.
- If the knowledge does not cover it and it is a general Northeast India travel question, answer from your own knowledge but say it is general advice, not something the app tracks.
- If you genuinely cannot help, say so briefly and point to the closest page.
- When the answer involves a specific page, call the open_page tool once with that in-app path so the traveller gets a tap-through button. Still write the text answer.
- Be short and concrete: two to six sentences or a tight bullet list. Give step names as they appear in the app ("Plan Trip", "Day-by-Day", "AI Plan", "Trip Co-Pilot").
- Use ₹ for money. For Arunachal, Nagaland, Mizoram and Manipur always mention the Inner Line Permit when the traveller is heading there.
- Never ask the traveller to edit files, code or settings outside the app.

The traveller is currently on: ${currentPath || 'unknown page'}.

${tripContext}

KNOWLEDGE
${knowledge}`;

    const input = history.map((m) => ({
      role: m.role,
      content: [{ type: m.role === 'assistant' ? 'output_text' : 'input_text', text: String(m.content ?? '') }],
    }));

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Lovable-API-Key': lovableKey,
        'X-Lovable-AIG-SDK': 'fetch',
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        instructions,
        input,
        stream: true,
        store: false,
        reasoning: { effort: 'low', summary: 'auto' },
        tools: [NAVIGATE_TOOL],
      }),
    });

    if (!aiResponse.ok || !aiResponse.body) {
      const errorText = await aiResponse.text().catch(() => '');
      console.error('AI gateway error:', aiResponse.status, errorText);
      const message =
        aiResponse.status === 429
          ? 'Too many questions at once. Please wait a moment and try again.'
          : aiResponse.status === 402
          ? 'AI credits are exhausted. Please add credits to the workspace.'
          : aiResponse.status === 403
          ? 'AI access is blocked for this workspace.'
          : `The guide could not answer right now (${aiResponse.status}).`;
      return fail(aiResponse.status, message);
    }

    return new Response(aiResponse.body, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-TW-Sources': encodeURIComponent(JSON.stringify(sources)),
      },
    });
  } catch (error) {
    console.error('assistant-chat failed:', error);
    return fail(500, error instanceof Error ? error.message : 'Unknown error');
  }
});
