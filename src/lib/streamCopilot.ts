// Streams the trip Co-Pilot chat from the `ai-copilot` edge function.
// Text arrives as output_text deltas; actionable suggestions arrive as a
// `suggest_changes` tool call.

import { readResponsesStream, readErrorMessage } from './sseToolStream';

export type CopilotSuggestion = {
  kind: 'add_stop' | 'split_day' | 'replace_activity' | 'warn';
  title: string;
  reason: string;
  place_name?: string | null;
  day_number?: number | null;
};

export type CopilotMessage = { role: 'user' | 'assistant'; content: string };

export type TripContext = {
  title?: string;
  start_date?: string;
  end_date?: string;
  travelers?: number;
  budget?: number;
  vehicle_type?: string;
  fuel_type?: string;
  mileage?: number;
  total_distance?: number;
  total_duration?: number;
  is_hill_route?: boolean;
  permit_states?: string[];
  waypoints?: { name: string; address?: string; lat?: number; lng?: number; type?: string }[];
  dayPlans?: any[];
};

export type CopilotCallbacks = {
  onTextDelta: (delta: string) => void;
  onSuggestions: (suggestions: CopilotSuggestion[]) => void;
  onDone: () => void;
  onError: (err: Error) => void;
  signal?: AbortSignal;
};

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-copilot`;

export async function streamCopilot(
  messages: CopilotMessage[],
  tripContext: TripContext,
  cb: CopilotCallbacks,
): Promise<void> {
  try {
    const resp = await fetch(FN_URL, {
      method: 'POST',
      signal: cb.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({ messages, tripContext }),
    });

    if (!resp.ok || !resp.body) {
      throw new Error(await readErrorMessage(resp, 'Co-Pilot is unavailable right now.'));
    }

    let streamError: string | null = null;
    let gotText = false;

    await readResponsesStream(resp.body, {
      onTextDelta: (delta) => {
        gotText = true;
        cb.onTextDelta(delta);
      },
      onFunctionCall: (name, args) => {
        if (name !== 'suggest_changes' || !args) return;
        try {
          const parsed = JSON.parse(args);
          if (Array.isArray(parsed?.suggestions) && parsed.suggestions.length) {
            cb.onSuggestions(parsed.suggestions);
          }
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
