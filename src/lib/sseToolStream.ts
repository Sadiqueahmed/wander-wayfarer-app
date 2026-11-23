// Shared SSE reader for OpenAI-compatible Chat Completions streaming responses
// that our edge functions pass through verbatim.
//
// Handles the standard Chat Completions SSE format:
//  - text deltas (`choices[0].delta.content`)
//  - function-call argument deltas (`choices[0].delta.tool_calls[].function.arguments`)
//  - completed function calls (accumulated from argument deltas)

export type ResponsesStreamHandlers = {
  onTextDelta?: (delta: string) => void;
  onArgsDelta?: (delta: string, callName?: string) => void;
  onFunctionCall?: (name: string, args: string) => void;
  onErrorEvent?: (message: string) => void;
};

// Accumulates tool call fragments across multiple SSE events
interface ToolCallAccumulator {
  name: string;
  arguments: string;
}

export async function readResponsesStream(
  body: ReadableStream<Uint8Array>,
  handlers: ResponsesStreamHandlers,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let done = false;

  // Track in-flight tool calls by index
  const toolCalls = new Map<number, ToolCallAccumulator>();

  while (!done) {
    const { done: streamDone, value } = await reader.read();
    if (streamDone) break;
    buffer += decoder.decode(value, { stream: true });

    let nl: number;
    while ((nl = buffer.indexOf('\n')) !== -1) {
      let line = buffer.slice(0, nl);
      buffer = buffer.slice(nl + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (!line || line.startsWith(':') || line.startsWith('event:')) continue;
      if (!line.startsWith('data:')) continue;

      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') {
        if (payload === '[DONE]') {
          // Emit any accumulated tool calls
          for (const [, tc] of toolCalls) {
            handlers.onFunctionCall?.(tc.name, tc.arguments);
          }
          toolCalls.clear();
          done = true;
        }
        continue;
      }

      let evt: any;
      try {
        evt = JSON.parse(payload);
      } catch {
        // The line ended in a newline, so it is complete: malformed, not partial.
        // Skip it. Putting it back would retry it forever and jam every event
        // after it (the guide then sat on "Loading…").
        continue;
      }

      // --- Chat Completions format ---
      if (evt?.choices) {
        const choice = evt.choices[0];
        if (!choice) continue;
        const delta = choice.delta;

        if (delta) {
          // Text content delta
          if (typeof delta.content === 'string') {
            handlers.onTextDelta?.(delta.content);
          }

          // Tool call deltas
          if (Array.isArray(delta.tool_calls)) {
            for (const tc of delta.tool_calls) {
              const idx = tc.index ?? 0;
              if (!toolCalls.has(idx)) {
                toolCalls.set(idx, {
                  name: tc.function?.name ?? '',
                  arguments: '',
                });
              }
              const acc = toolCalls.get(idx)!;
              if (tc.function?.name) acc.name = tc.function.name;
              if (tc.function?.arguments) {
                acc.arguments += tc.function.arguments;
                handlers.onArgsDelta?.(tc.function.arguments, acc.name);
              }
            }
          }
        }

        // When finish_reason is set, the turn is complete
        if (choice.finish_reason === 'tool_calls' || choice.finish_reason === 'stop') {
          // Emit completed tool calls
          for (const [, tc] of toolCalls) {
            if (tc.name && tc.arguments) {
              handlers.onFunctionCall?.(tc.name, tc.arguments);
            }
          }
          toolCalls.clear();

          if (choice.finish_reason === 'stop') {
            done = true;
          }
        }
        continue;
      }

      // --- Legacy Responses API format (backward compat) ---
      switch (evt?.type) {
        case 'response.output_text.delta':
          if (typeof evt.delta === 'string') handlers.onTextDelta?.(evt.delta);
          break;
        case 'response.function_call_arguments.delta':
          if (typeof evt.delta === 'string') handlers.onArgsDelta?.(evt.delta, evt.name);
          break;
        case 'response.output_item.done':
          if (evt.item?.type === 'function_call') {
            handlers.onFunctionCall?.(evt.item.name, evt.item.arguments ?? '');
          }
          break;
        case 'error':
        case 'response.failed':
          handlers.onErrorEvent?.(
            evt.error?.message || evt.response?.error?.message || 'The AI stream failed.',
          );
          done = true;
          break;
        case 'response.completed':
          done = true;
          break;
        default:
          break;
      }

      // --- Error events (both formats) ---
      if (evt?.error) {
        handlers.onErrorEvent?.(
          typeof evt.error === 'string' ? evt.error : evt.error?.message || 'The AI stream failed.',
        );
        done = true;
      }
    }
  }
  // Stop reading once the answer is complete (keep-alive pings may still follow).
  reader.cancel().catch(() => {});
}

export async function readErrorMessage(resp: Response, fallback: string): Promise<string> {
  try {
    const j = await resp.json();
    if (j?.error) return typeof j.error === 'string' ? j.error : JSON.stringify(j.error);
  } catch {
    /* ignore */
  }
  return fallback;
}
