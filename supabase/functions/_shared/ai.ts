// Shared AI client for edge functions.
//
// Talks to any OpenAI-compatible Chat Completions endpoint. Defaults to
// Google Gemini's OpenAI-compatible API, so existing request bodies
// (messages, tools, tool_choice, stream) work unchanged.
//
// Required secret (set with `supabase secrets set`):
//   GEMINI_API_KEY   — or AI_API_KEY for a different provider
// Optional:
//   AI_BASE_URL      — defaults to Gemini's OpenAI-compatible endpoint
//   AI_MODEL         — defaults to gemini-3.8-flash; applies to every function
//   AI_REASONING_EFFORT — minimal | low | medium | high (Gemini default here: low)
//   AI_EMBEDDING_MODEL — defaults to gemini-embedding-2 (must return 3072 dims)
//   AI_FALLBACK_MODEL — tried when the main model is overloaded
//                       (defaults to gemini-3.5-flash-lite on Gemini; "none" disables)
//
// gemini-2.5-flash was deprecated on 2026-11-02 and returns 404 for new API
// keys. Gemini 3.x always "thinks", and thinking tokens count toward the output
// cap, so without a low effort a long itinerary can stall or get truncated.

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
const DEFAULT_MODEL = 'gemini-3.8-flash';
const DEFAULT_REASONING_EFFORT = 'low';
const DEFAULT_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
// Overloaded / rate-limited / transient upstream errors worth another attempt.
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
// Wait before each retry. Gemini "high demand" 503s often last 5-15 s, so
// back-to-back retries (the old 1.5 s gap) all hit the same spike.
// Worst case adds ~14 s before the first byte; callers stream or keep alive.
const RETRY_DELAYS_MS = [2000, 4000, 8000];
const MAX_RETRY_AFTER_MS = 10_000;

/** Delay before retry `n` (1-based): honours a short Retry-After, adds jitter. */
function retryDelay(n: number, res: Response): number {
  const after = Number(res.headers.get('retry-after'));
  if (after > 0) return Math.min(after * 1000, MAX_RETRY_AFTER_MS);
  const base = RETRY_DELAYS_MS[Math.min(n, RETRY_DELAYS_MS.length) - 1];
  return base + Math.floor(Math.random() * 500);
}

/**
 * What to tell the rider when the AI call failed. Never passes Google's raw
 * text through ("This model is currently experiencing high demand…").
 */
export function aiErrorMessage(status: number): string {
  if (status === 402) return 'AI quota used up for now. Please try again later.';
  if (RETRYABLE_STATUS.has(status)) {
    return 'The AI is very busy right now. Wait a minute, then try again.';
  }
  return `The AI request failed (${status}). Please try again.`;
}
// Must produce 3072-dim vectors: kb_chunks.embedding is vector(3072).
// text-embedding-004 (768-dim) is retired. Override with AI_EMBEDDING_MODEL.
const DEFAULT_EMBEDDING_MODEL = 'gemini-embedding-2';
export const EMBEDDING_DIMS = 3072;
// Generous enough for a multi-day itinerary JSON, small enough to bound a runaway reply.
const MAX_OUTPUT_TOKENS = 16384;

export function getAIKey(): string | undefined {
  return Deno.env.get('AI_API_KEY') ?? Deno.env.get('GEMINI_API_KEY');
}

export const AI_KEY_MISSING_MESSAGE =
  'AI is not configured. Set the GEMINI_API_KEY (or AI_API_KEY) secret for edge functions.';

// One model for every function, chosen here or by the AI_MODEL secret. The
// per-function `model` values in request bodies are ignored: they were all
// hardcoded to models that have since been retired.
function resolveModel(): string {
  return Deno.env.get('AI_MODEL') || DEFAULT_MODEL;
}

/** Model to try after the main one is overloaded, or undefined for none. */
function resolveFallbackModel(): string | undefined {
  const override = Deno.env.get('AI_FALLBACK_MODEL');
  if (override) return override === 'none' ? undefined : override;
  return Deno.env.get('AI_BASE_URL') ? undefined : DEFAULT_FALLBACK_MODEL;
}

/** Reasoning effort to send, or undefined to send none (non-Gemini providers). */
function resolveReasoningEffort(): string | undefined {
  const override = Deno.env.get('AI_REASONING_EFFORT');
  if (override) return override;
  return Deno.env.get('AI_BASE_URL') ? undefined : DEFAULT_REASONING_EFFORT;
}

/** The embedding model in use; kb-ingest stores it with every chunk. */
export function embeddingModel(): string {
  return Deno.env.get('AI_EMBEDDING_MODEL') || DEFAULT_EMBEDDING_MODEL;
}

function resolveEmbeddingModel(requested?: string): string {
  if (!requested) return embeddingModel();
  return requested.includes('/') ? requested.split('/').pop()! : requested;
}

/** Gemini's function-calling schema rejects `additionalProperties`. */
function sanitizeSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitizeSchema);
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (k === 'additionalProperties') continue;
      out[k] = sanitizeSchema(v);
    }
    return out;
  }
  return node;
}

function getBaseUrl(): string {
  return (Deno.env.get('AI_BASE_URL') ?? DEFAULT_BASE_URL).replace(/\/$/, '');
}

/**
 * Drop-in replacement for `fetch(<chat completions url>, init)`.
 * Injects the endpoint, API key, model and normalises tool schemas.
 */
export async function aiFetch(init: RequestInit): Promise<Response> {
  const key = getAIKey();
  if (!key) throw new Error(AI_KEY_MISSING_MESSAGE);

  const baseUrl = getBaseUrl();

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${key}`);
  headers.set('Content-Type', 'application/json');
  const url = `${baseUrl}/chat/completions`;

  let parsed: Record<string, unknown> | null = null;
  if (typeof init.body === 'string') {
    try {
      parsed = JSON.parse(init.body);
    } catch {
      parsed = null; // Non-JSON body — send as-is, no model handling.
    }
  }
  if (!parsed) return fetch(url, { ...init, headers });

  const effort = resolveReasoningEffort();
  if (effort && parsed.reasoning_effort == null) parsed.reasoning_effort = effort;
  // Hard ceiling on output size (cost guard); callers may ask for less.
  parsed.max_tokens = Math.min(Number(parsed.max_tokens) || MAX_OUTPUT_TOKENS, MAX_OUTPUT_TOKENS);
  if (Array.isArray(parsed.tools)) parsed.tools = sanitizeSchema(parsed.tools);

  // Main, fallback, main, fallback, with growing gaps: alternating means a
  // spike on one model doesn't burn every attempt. Only failures before any
  // output is streamed are retried.
  const main = resolveModel();
  const fallback = resolveFallbackModel();
  const attempts = fallback && fallback !== main ? [main, fallback, main, fallback] : [main, main, main];

  let res: Response | undefined;
  for (let i = 0; i < attempts.length; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, retryDelay(i, res!)));
    res = await fetch(url, { ...init, headers, body: JSON.stringify({ ...parsed, model: attempts[i] }) });
    if (res.ok || !RETRYABLE_STATUS.has(res.status) || i === attempts.length - 1) return res;
    console.warn(`AI ${attempts[i]} returned ${res.status}; retrying (${i + 1}/${attempts.length - 1})`);
    await res.body?.cancel().catch(() => {});
  }
  return res!;
}

/**
 * Embed one or more texts using the OpenAI-compatible /embeddings endpoint.
 * Returns one vector per input string.
 */
export async function aiEmbed(
  inputs: string | string[],
  model?: string,
): Promise<number[][]> {
  const key = getAIKey();
  if (!key) throw new Error(AI_KEY_MISSING_MESSAGE);

  const baseUrl = getBaseUrl();
  const resolvedModel = resolveEmbeddingModel(model);
  const inputArray = Array.isArray(inputs) ? inputs : [inputs];

  const res = await fetch(`${baseUrl}/embeddings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({ model: resolvedModel, input: inputArray }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Embedding request failed (${res.status}): ${body}`);
  }

  const json = await res.json();
  const data = (json?.data ?? []) as { index: number; embedding: number[] }[];
  const ordered = new Array<number[]>(inputArray.length);
  for (const item of data) ordered[item.index ?? 0] = item.embedding;
  if (ordered.some((v) => !Array.isArray(v))) {
    throw new Error('Embedding response was incomplete');
  }
  const wrong = ordered.find((v) => v.length !== EMBEDDING_DIMS);
  if (wrong) {
    throw new Error(`Embedding model ${resolvedModel} returned ${wrong.length} dims; expected ${EMBEDDING_DIMS}`);
  }
  return ordered;
}

/**
 * Starts an SSE response immediately and pipes the upstream AI stream into it.
 *
 * Gemini does not stream tool-call arguments: a forced tool call arrives in one
 * piece after the whole answer is generated. Without this, the client sees no
 * bytes at all for a minute or more and the platform's idle timeout kills the
 * request. Comment lines (": ping") keep it alive and are ignored by SSE
 * readers. Upstream failures are sent as a `data: {"error": ...}` event.
 *
 * Optional `tap` rewrites the upstream text on its way through (see sseTap.ts),
 * and `onFinish` runs after a successful upstream stream, still inside the
 * kept-alive response, so it can send more events before the stream closes.
 */
export function keepAliveSSE(
  upstream: Promise<Response>,
  headers: Record<string, string>,
  describeError: (status: number, body: string) => string,
  opts: {
    tap?: { push(chunk: string): string; flush(): string };
    onFinish?: (send: (s: string) => void) => Promise<void>;
  } = {},
): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (s: string) => {
        try { controller.enqueue(enc.encode(s)); } catch { /* client gone */ }
      };
      send(': connected\n\n');
      const ping = setInterval(() => send(': ping\n\n'), 10_000);
      try {
        const res = await upstream;
        if (!res.ok || !res.body) {
          const body = await res.text().catch(() => '');
          console.error('AI API error:', res.status, body.slice(0, 1000));
          send(`data: ${JSON.stringify({ error: describeError(res.status, body) })}\n\n`);
          return;
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (opts.tap) {
            const out = opts.tap.push(dec.decode(value, { stream: true }));
            if (out) send(out);
          } else {
            controller.enqueue(value);
          }
        }
        if (opts.tap) {
          const rest = opts.tap.push(dec.decode()) + opts.tap.flush();
          if (rest) send(rest);
        }
        if (opts.onFinish) await opts.onFinish(send);
      } catch (err) {
        console.error('AI stream failed:', err);
        send(`data: ${JSON.stringify({ error: err instanceof Error ? err.message : 'The AI stream failed.' })}\n\n`);
      } finally {
        clearInterval(ping);
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });
  return new Response(stream, {
    headers: {
      ...headers,
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
