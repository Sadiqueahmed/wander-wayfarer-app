// Watches a Chat Completions SSE stream on its way to the client (R1.20).
//
// The guide's model sometimes answers with only a tool call (open_page) and no
// text, which left riders with "I could not answer that one". The tap notes
// whether any text came and which tool calls did, and holds back the stream's
// end markers ("data: [DONE]" and finish_reason "stop", which make the client
// stop reading). The caller can then stream a follow-up text answer and close
// the stream itself with END_EVENT.
// Pure string code, no Deno APIs, so it is unit tested from src/lib/__tests__.

export interface TapToolCall {
  name: string;
  args: string;
}

export interface SseTap {
  /** Feed raw upstream text; returns the text to forward to the client. */
  push(chunk: string): string;
  /** Any trailing partial line, forwarded as-is at the end. */
  flush(): string;
  readonly sawText: boolean;
  /** Completed tool calls by index, in stream order. */
  toolCalls(): TapToolCall[];
}

export const END_EVENT = 'data: [DONE]\n\n';

export function createSseTap(): SseTap {
  let buffer = '';
  let sawText = false;
  const calls = new Map<number, TapToolCall>();

  const handleLine = (line: string): string | null => {
    const bare = line.endsWith('\r') ? line.slice(0, -1) : line;
    if (!bare.startsWith('data:')) return line;
    const payload = bare.slice(5).trim();
    if (payload === '[DONE]') return null;

    let evt: any;
    try {
      evt = JSON.parse(payload);
    } catch {
      return line;
    }
    const choice = evt?.choices?.[0];
    if (!choice) return line;

    const delta = choice.delta;
    if (typeof delta?.content === 'string' && delta.content.trim()) sawText = true;
    if (Array.isArray(delta?.tool_calls)) {
      for (const tc of delta.tool_calls) {
        const idx = tc.index ?? 0;
        const acc = calls.get(idx) ?? { name: '', args: '' };
        if (tc.function?.name) acc.name = tc.function.name;
        if (tc.function?.arguments) acc.args += tc.function.arguments;
        calls.set(idx, acc);
      }
    }

    if (choice.finish_reason === 'stop') {
      choice.finish_reason = null;
      return `data: ${JSON.stringify(evt)}`;
    }
    return line;
  };

  return {
    push(chunk) {
      buffer += chunk;
      let out = '';
      let nl: number;
      while ((nl = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        const kept = handleLine(line);
        if (kept !== null) out += `${kept}\n`;
      }
      return out;
    },
    flush() {
      const rest = buffer;
      buffer = '';
      if (!rest) return '';
      const kept = handleLine(rest);
      return kept === null ? '' : kept;
    },
    get sawText() {
      return sawText;
    },
    toolCalls() {
      return [...calls.entries()].sort(([a], [b]) => a - b).map(([, c]) => c);
    },
  };
}
