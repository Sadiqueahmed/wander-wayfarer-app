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
//   AI_MODEL         — defaults to gemini-2.5-flash

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
const DEFAULT_MODEL = 'gemini-2.5-flash';

export function getAIKey(): string | undefined {
  return Deno.env.get('AI_API_KEY') ?? Deno.env.get('GEMINI_API_KEY');
}

export const AI_KEY_MISSING_MESSAGE =
  'AI is not configured. Set the GEMINI_API_KEY (or AI_API_KEY) secret for edge functions.';

function resolveModel(requested?: string): string {
  const override = Deno.env.get('AI_MODEL');
  if (override) return override;
  if (!requested) return DEFAULT_MODEL;
  // Strip gateway-style vendor prefixes, e.g. "google/gemini-2.5-flash".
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

/**
 * Drop-in replacement for `fetch(<chat completions url>, init)`.
 * Injects the endpoint, API key, model and normalises tool schemas.
 */
export async function aiFetch(init: RequestInit): Promise<Response> {
  const key = getAIKey();
  if (!key) throw new Error(AI_KEY_MISSING_MESSAGE);

  const baseUrl = (Deno.env.get('AI_BASE_URL') ?? DEFAULT_BASE_URL).replace(/\/$/, '');

  let body = init.body;
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      parsed.model = resolveModel(parsed.model);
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
