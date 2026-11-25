// Ridgeloom Guide — retrieval-augmented assistant.
// Embeds the traveller's question, retrieves the closest knowledge-base chunks,
// adds the signed-in traveller's own trips, and streams a grounded answer.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { aiFetch, aiEmbed, getAIKey, keepAliveSSE, AI_KEY_MISSING_MESSAGE } from '../_shared/ai.ts';

import { guarded } from "../_shared/guard.ts";
import { createSseTap, END_EVENT } from '../_shared/sseTap.ts';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Expose-Headers': 'X-TW-Sources',
};

const MATCH_COUNT = 8;
const MODEL = 'gemini-3.8-flash';
// Retrieval must never hold the answer back for long: past this, answer without it.
const EMBED_TIMEOUT_MS = 8_000;

interface ChatMessage { role: 'user' | 'assistant'; content: string }

const NAVIGATE_TOOL = {
  type: 'function',
  function: {
    name: 'open_page',
    description:
      'Offer the traveller a one-tap link to the page in Ridgeloom that does what they asked about. Call this whenever your answer points at a specific page.',
    parameters: {
      type: 'object',
      required: ['path', 'label'],
      properties: {
        path: { type: 'string', description: 'In-app path, e.g. "/plan" or "/permits#ilp-gates".' },
        label: { type: 'string', description: 'Short button label, e.g. "Open Plan Trip".' },
      },
    },
  },
};

async function embedQuery(text: string): Promise<number[]> {
  let timer: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`embedding timed out after ${EMBED_TIMEOUT_MS} ms`)), EMBED_TIMEOUT_MS);
  });
  try {
    const vectors = await Promise.race([aiEmbed(text), timeout]);
    return vectors[0];
  } finally {
    clearTimeout(timer);
  }
}

serve(guarded({ fn: 'assistant-chat', auth: 'user', dailyLimit: 60 }, async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const fail = (status: number, error: string) =>
    new Response(JSON.stringify({ error }), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  try {
    const { messages, currentPath } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) return fail(400, 'messages are required');

    const aiKey = getAIKey();
    if (!aiKey) return fail(500, AI_KEY_MISSING_MESSAGE);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(supabaseUrl, serviceKey);

    const history = (messages as ChatMessage[]).slice(-12);
    const question = [...history].reverse().find((m) => m.role === 'user')?.content?.slice(0, 2000) || '';
    if (!question.trim()) return fail(400, 'A question is required');

    // ---- Retrieval -------------------------------------------------------
    let matches: any[] = [];
    try {
      const embedding = await embedQuery(question);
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

    const systemPrompt = `You are Ridgeloom Guide, the in-app assistant for Ridgeloom — a road-trip planner for Northeast India.

Your job is to help the traveller use the app and plan real trips in the region.

Rules:
- Answer from the KNOWLEDGE below whenever it covers the question, and describe the app exactly as the knowledge says. Never invent buttons, pages or features.
- If the knowledge does not cover it and it is a general Northeast India travel question, answer from your own knowledge but say it is general advice, not something the app tracks.
- If you genuinely cannot help, say so briefly and point to the closest page.
- When the answer involves a specific page, call the open_page tool once with that in-app path so the traveller gets a tap-through button. Still write the text answer.
- Be short and concrete: two to six sentences or a tight bullet list. Give step names as they appear in the app ("Plan Trip", "Day-by-Day", "AI Plan", "Trip Co-Pilot").
- Use ₹ for money. For Arunachal, Nagaland, Mizoram and Manipur always mention the Inner Line Permit when the traveller is heading there.
- Never ask the traveller to edit files, code or settings outside the app.
- For stay or homestay questions, name the verified stays in the KNOWLEDGE for the place the traveller means (or along their trip), with the village and the ₹ range when known, and call open_page with that stay's page. If none match, say Ridgeloom has no verified stay there yet and offer /stays. Never invent a stay, price or phone number.
- For riding questions, point to the app's own tools: Ride Mode (/road/ride) for the riding screen, Ride Together for group rides (start from a saved trip or join with a code), "Save offline" and Offline trips (/offline) for no signal, and convoys on festival pages for riding to a festival. Navigation always hands off to Google Maps; never claim the app gives turn-by-turn directions.

The traveller is currently on: ${currentPath || 'unknown page'}.

${tripContext}

KNOWLEDGE
${knowledge}`;

    // Build Chat Completions messages: system + history
    const chatMessages = [
      { role: 'system', content: systemPrompt },
      ...history.map((m) => ({
        // Only user/assistant turns from the client; never a client-supplied system prompt.
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content ?? '').slice(0, 2000),
      })),
    ];

    console.log('Calling AI for assistant chat (stream)');

    // keepAliveSSE starts the response at once and pings every 10 s. Gemini sends
    // a tool call (open_page) in one piece only after the whole answer, so without
    // the pings the stream can sit silent until the platform's idle timeout kills it,
    // which left the guide stuck on "Loading…".
    const aiResponse = aiFetch({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        messages: chatMessages,
        stream: true,
        tools: [NAVIGATE_TOOL],
      }),
    });

    // The model sometimes answers with only the open_page tool call and no words
    // (R1.20: "can you find some good homestays too" got "I could not answer that
    // one"). The tap holds back the stream's end; if no text came, ask once more
    // for the text alone, without tools, and stream it after the button.
    const tap = createSseTap();
    const describe = (status: number) =>
      status === 429
        ? 'Too many questions at once. Please wait a moment and try again.'
        : status === 402
        ? 'AI credits are exhausted. Please try again later.'
        : status === 403
        ? 'AI access is blocked. Check the API key configuration.'
        : `The guide could not answer right now (${status}).`;

    return keepAliveSSE(
      aiResponse,
      { ...corsHeaders, 'X-TW-Sources': encodeURIComponent(JSON.stringify(sources)) },
      describe,
      {
        tap,
        onFinish: async (send) => {
          try {
            if (!tap.sawText) {
              let shown = '';
              const call = tap.toolCalls().find((c) => c.name === 'open_page');
              try {
                const a = call ? JSON.parse(call.args) : null;
                if (a?.label) shown = `The traveller has already been shown a "${a.label}" button (${a.path}). `;
              } catch { /* malformed args: ask without the note */ }
              console.warn('assistant-chat: no text in the answer; asking again for text only');
              const res = await aiFetch({
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  model: MODEL,
                  stream: true,
                  messages: [
                    ...chatMessages,
                    { role: 'system', content: `${shown}Now write the text answer to the traveller's last message, following the rules above. Do not only point at a page.` },
                  ],
                }),
              });
              if (res.ok && res.body) {
                const again = createSseTap();
                const reader = res.body.getReader();
                const dec = new TextDecoder();
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  const out = again.push(dec.decode(value, { stream: true }));
                  if (out) send(out);
                }
                const rest = again.push(dec.decode()) + again.flush();
                if (rest) send(rest);
              } else {
                console.error('assistant-chat follow-up failed:', res.status, (await res.text().catch(() => '')).slice(0, 500));
              }
            }
          } catch (err) {
            console.error('assistant-chat follow-up failed:', err);
          } finally {
            send(END_EVENT);
          }
        },
      },
    );
  } catch (error) {
    console.error('assistant-chat failed:', error);
    return fail(500, error instanceof Error ? error.message : 'Unknown error');
  }
}));
