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
//
// gemini-2.5-flash was deprecated on 2026-11-02 and returns 404 for new API
// keys. Gemini 3.x always "thinks", and thinking tokens count toward the output
// cap, so without a low effort a long itinerary can stall or get truncated.

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
const DEFAULT_MODEL = 'gemini-3.8-flash';
const DEFAULT_REASONING_EFFORT = 'low';
const DEFAULT_EMBEDDING_MODEL = 'text-embedding-004';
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

/** Reasoning effort to send, or undefined to send none (non-Gemini providers). */
function resolveReasoningEffort(): string | undefined {
  const override = Deno.env.get('AI_REASONING_EFFORT');
  if (override) return override;
  return Deno.env.get('AI_BASE_URL') ? undefined : DEFAULT_REASONING_EFFORT;
}

function resolveEmbeddingModel(requested?: string): string {
  if (!requested) return DEFAULT_EMBEDDING_MODEL;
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

  let body = init.body;
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      parsed.model = resolveModel();
      const effort = resolveReasoningEffort();
      if (effort && parsed.reasoning_effort == null) parsed.reasoning_effort = effort;
      // Hard ceiling on output size (cost guard); callers may ask for less.
      parsed.max_tokens = Math.min(Number(parsed.max_tokens) || MAX_OUTPUT_TOKENS, MAX_OUTPUT_TOKENS);
      if (Array.isArray(parsed.tools)) parsed.tools = sanitizeSchema(parsed.tools);
      body = JSON.stringify(parsed);
    } catch {
      // Non-JSON body — send as-is.
    }
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${key}`);
  headers.set('Content-Type', 'application/json');

  return fetch(`${baseUrl}/chat/completions`, { ...init, headers, body });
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
  return ordered;
}
