// Streams the in-app Ridgeloom Guide from the `assistant-chat` edge function.

import { readResponsesStream, readErrorMessage } from './sseToolStream';
import { AuthRequiredError } from './aiAuth';

export type AssistantMessage = { role: 'user' | 'assistant'; content: string };

export type AssistantSource = { title: string; url?: string | null; kind?: string };

export type AssistantAction = { path: string; label: string };

export type AssistantCallbacks = {
  onSources: (sources: AssistantSource[]) => void;
  onTextDelta: (delta: string) => void;
  onAction: (action: AssistantAction) => void;
  onDone: () => void;
  onError: (err: Error) => void;
  signal?: AbortSignal;
};

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/assistant-chat`;

// The server answers at once and pings every 10 s, so a long silence means the
// connection is dead. Give up instead of leaving the reply on "Loading…".
export const FIRST_BYTE_TIMEOUT_MS = 30_000;
export const IDLE_TIMEOUT_MS = 45_000;
export const TIMEOUT_MESSAGE = 'The guide took too long. Try again.';

/** Wraps a body so each chunk (pings included) resets the idle timer. */
function watchIdle(body: ReadableStream<Uint8Array>, bump: () => void): ReadableStream<Uint8Array> {
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bump();
        controller.enqueue(chunk);
      },
    }),
  );
}

export async function streamAssistant(
  messages: AssistantMessage[],
  currentPath: string,
  accessToken: string | null,
  cb: AssistantCallbacks,
): Promise<void> {
  // Our own controller: aborts on the caller's signal or on a timeout.
  const controller = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ms);
  };
  const onCallerAbort = () => controller.abort();
  if (cb.signal?.aborted) return;
  cb.signal?.addEventListener('abort', onCallerAbort);

  try {
    if (!accessToken) throw new AuthRequiredError();
    arm(FIRST_BYTE_TIMEOUT_MS);
    const resp = await fetch(FN_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({ messages, currentPath }),
    });

    if (!resp.ok || !resp.body) {
      throw new Error(await readErrorMessage(resp, 'The guide is unavailable right now.'));
    }

    const rawSources = resp.headers.get('X-TW-Sources');
    if (rawSources) {
      try {
        const parsed = JSON.parse(decodeURIComponent(rawSources));
        if (Array.isArray(parsed) && parsed.length) cb.onSources(parsed);
      } catch {
        /* ignore malformed source header */
      }
    }

    let streamError: string | null = null;
    let gotText = false;

    arm(IDLE_TIMEOUT_MS);
    await readResponsesStream(watchIdle(resp.body, () => arm(IDLE_TIMEOUT_MS)), {
      onTextDelta: (delta) => {
        gotText = true;
        cb.onTextDelta(delta);
      },
      onFunctionCall: (name, args) => {
        if (name !== 'open_page' || !args) return;
        try {
          const parsed = JSON.parse(args);
          if (parsed?.path && parsed?.label) cb.onAction({ path: String(parsed.path), label: String(parsed.label) });
        } catch {
          /* ignore malformed tool args */
        }
      },
      onErrorEvent: (message) => {
        streamError = message;
      },
    });

    if (streamError && !gotText) throw new Error(streamError);
    cb.onDone();
  } catch (err: any) {
    if (timedOut) {
      cb.onError(new Error(TIMEOUT_MESSAGE));
      return;
    }
    if (err?.name === 'AbortError') return;
    cb.onError(err instanceof Error ? err : new Error(String(err)));
  } finally {
    clearTimeout(timer);
    cb.signal?.removeEventListener('abort', onCallerAbort);
  }
}
