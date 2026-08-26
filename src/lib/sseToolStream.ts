// Shared SSE reader for the Lovable AI Gateway Responses API streams that our
// edge functions pass through verbatim.
//
// Emits:
//  - text deltas (`response.output_text.delta`)
//  - function-call argument deltas (`response.function_call_arguments.delta`)
//  - completed function calls (`response.output_item.done` of type function_call)

export type ResponsesStreamHandlers = {
  onTextDelta?: (delta: string) => void;
  onArgsDelta?: (delta: string, callName?: string) => void;
  onFunctionCall?: (name: string, args: string) => void;
  onErrorEvent?: (message: string) => void;
};

export async function readResponsesStream(
  body: ReadableStream<Uint8Array>,
  handlers: ResponsesStreamHandlers,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let done = false;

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
        if (payload === '[DONE]') done = true;
        continue;
      }

      let evt: any;
      try {
        evt = JSON.parse(payload);
      } catch {
        // Incomplete JSON — put it back and wait for more bytes.
        buffer = line + '\n' + buffer;
        nl = -1;
        break;
      }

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
      if (nl === -1) break;
    }
  }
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
