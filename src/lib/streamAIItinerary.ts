// Streams an itinerary from the `ai-itinerary` edge function and yields
// partial day objects as they finish streaming. The edge function forwards
// the AI provider's OpenAI-compatible SSE response; tool-call arguments arrive as
// string deltas that, when concatenated, form the JSON for `create_itinerary`.

import { readErrorMessage, readResponsesStream } from './sseToolStream';
type Waypoint = { id: string; name: string; address?: string; type?: string };
type TripData = {
  start_date?: string;
  end_date?: string;
  budget?: any;
  travelers?: any;
  vehicle_type?: any;
  fuel_type?: any;
  mileage?: any;
};

export type RouteContext = {
  distanceKm?: number;
  durationMin?: number;
  isHillRoute?: boolean;
  legs?: { from?: string; to?: string; distanceKm?: number; durationMin?: number }[];
};

export type PartialItinerary = {
  days: any[];
  total_estimated_cost?: number;
  tips?: string[];
};

export type StreamCallbacks = {
  onPartial: (itinerary: PartialItinerary) => void;
  onDone: (itinerary: PartialItinerary) => void;
  onError: (err: Error) => void;
  signal?: AbortSignal;
};

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-itinerary`;

// Extract complete top-level objects from an array buffer like `[{...},{...},{...`.
// Returns parsed objects + the index up to which we've consumed.
function extractCompleteObjects(buf: string, startAt: number): { items: any[]; nextIndex: number } {
  const items: any[] = [];
  let i = startAt;
  let depth = 0;
  let objStart = -1;
  let inString = false;
  let escape = false;
  for (; i < buf.length; i++) {
    const ch = buf[i];
    if (inString) {
      if (escape) { escape = false; continue; }
      if (ch === '\\') { escape = true; continue; }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; continue; }
    if (ch === '{') {
      if (depth === 0) objStart = i;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0 && objStart !== -1) {
        const slice = buf.slice(objStart, i + 1);
        try {
          items.push(JSON.parse(slice));
        } catch {
          // skip malformed
        }
        objStart = -1;
      }
    }
  }
  // nextIndex stays at the start of the in-progress object (or end of buf)
  return { items, nextIndex: objStart === -1 ? i : objStart };
}

function tryParseFinal(args: string): PartialItinerary | null {
  try {
    const parsed = JSON.parse(args);
    if (parsed && Array.isArray(parsed.days)) return parsed;
  } catch { /* not complete yet */ }
  return null;
}

export async function streamAIItinerary(
  waypoints: Waypoint[],
  tripData: TripData,
  cb: StreamCallbacks,
  routeData?: RouteContext,
): Promise<void> {
  try {
    const resp = await fetch(FN_URL, {
      method: 'POST',
      signal: cb.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({ waypoints, tripData, routeData, stream: true }),
    });

    if (!resp.ok || !resp.body) {
      throw new Error(await readErrorMessage(resp, 'Failed to start AI stream'));
    }

    let argsBuffer = '';
    let daysArrayStart = -1; // index in argsBuffer where the days [ opens
    let daysCursor = 0; // next index inside the days array to scan
    const emittedDays: any[] = [];
    let streamError: string | null = null;

    const emitPartial = () => {
      if (daysArrayStart !== -1) {
        const arrBody = argsBuffer.slice(daysArrayStart + 1);
        const { items, nextIndex } = extractCompleteObjects(arrBody, daysCursor);
        if (items.length) {
          emittedDays.push(...items);
          daysCursor = nextIndex;
          cb.onPartial({ days: [...emittedDays] });
        }
      }
    };

    const handleArgsDelta = (delta: string) => {
      argsBuffer += delta;
      if (daysArrayStart === -1) {
        const m = argsBuffer.match(/"days"\s*:\s*\[/);
        if (m && m.index !== undefined) {
          daysArrayStart = m.index + m[0].length - 1; // position of [
        }
      }
      emitPartial();
    };

    await readResponsesStream(resp.body, {
      onArgsDelta: handleArgsDelta,
      onFunctionCall: (_name, args) => {
        if (args && args.length > argsBuffer.length) argsBuffer = args;
      },
      onErrorEvent: (message) => {
        streamError = message;
      },
    });

    if (streamError && emittedDays.length === 0) {
      throw new Error(streamError);
    }

    const final = tryParseFinal(argsBuffer) ?? { days: emittedDays };
    cb.onDone(final);
  } catch (err: any) {
    if (err?.name === 'AbortError') return;
    cb.onError(err instanceof Error ? err : new Error(String(err)));
  }
}
