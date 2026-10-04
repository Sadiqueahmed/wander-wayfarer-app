// Streams an itinerary from the `ai-itinerary` edge function and yields
// partial day objects as they finish streaming. The edge function forwards
// the AI provider's OpenAI-compatible SSE response; tool-call arguments arrive as
// string deltas that, when concatenated, form the JSON for `create_itinerary`.

type Waypoint = { id: string; name: string; address?: string; type?: string };
type TripData = {
  start_date?: string;
  end_date?: string;
  budget?: any;
  travelers?: any;
  vehicle_type?: any;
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
  cb: StreamCallbacks
): Promise<void> {
  try {
    const resp = await fetch(FN_URL, {
      method: 'POST',
      signal: cb.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
      body: JSON.stringify({ waypoints, tripData, stream: true }),
    });

    if (!resp.ok || !resp.body) {
      let message = 'Failed to start AI stream';
      try {
        const j = await resp.json();
        if (j?.error) message = j.error;
      } catch { /* ignore */ }
      throw new Error(message);
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let textBuffer = '';
    let argsBuffer = '';
    let daysArrayStart = -1; // index in argsBuffer where the days [ opens
    let daysCursor = 0; // next index inside the days array to scan
    const emittedDays: any[] = [];
    let streamDone = false;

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

    while (!streamDone) {
      const { done, value } = await reader.read();
      if (done) break;
      textBuffer += decoder.decode(value, { stream: true });

      let nl: number;
      while ((nl = textBuffer.indexOf('\n')) !== -1) {
        let line = textBuffer.slice(0, nl);
        textBuffer = textBuffer.slice(nl + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        if (!line || line.startsWith(':')) continue;
        if (!line.startsWith('data: ')) continue;
        const payload = line.slice(6).trim();
        if (payload === '[DONE]') { streamDone = true; break; }
        try {
          const parsed = JSON.parse(payload);
          const choice = parsed.choices?.[0];
          const toolCalls = choice?.delta?.tool_calls;
          if (toolCalls && Array.isArray(toolCalls)) {
            for (const tc of toolCalls) {
              const d = tc?.function?.arguments;
              if (typeof d === 'string' && d.length) handleArgsDelta(d);
            }
          }
        } catch {
          textBuffer = line + '\n' + textBuffer;
          break;
        }
      }
    }

    const final = tryParseFinal(argsBuffer) ?? { days: emittedDays };
    cb.onDone(final);
  } catch (err: any) {
    if (err?.name === 'AbortError') return;
    cb.onError(err instanceof Error ? err : new Error(String(err)));
  }
}