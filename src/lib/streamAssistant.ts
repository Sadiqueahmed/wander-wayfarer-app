// Streams the in-app TripWeave Guide from the `assistant-chat` edge function.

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

export async function streamAssistant(
  messages: AssistantMessage[],
  currentPath: string,
  accessToken: string | null,
  cb: AssistantCallbacks,
): Promise<void> {
  try {
    if (!accessToken) throw new AuthRequiredError();
    const resp = await fetch(FN_URL, {
      method: 'POST',
      signal: cb.signal,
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

    await readResponsesStream(resp.body, {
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
    if (err?.name === 'AbortError') return;
    cb.onError(err instanceof Error ? err : new Error(String(err)));
  }
}
