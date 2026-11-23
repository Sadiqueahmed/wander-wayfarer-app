import { afterEach, describe, expect, it, vi } from 'vitest';
import { readResponsesStream } from '../sseToolStream';
import { streamAssistant, TIMEOUT_MESSAGE, IDLE_TIMEOUT_MS } from '../streamAssistant';

// aiAuth imports the Supabase client, which needs localStorage (not in CI's Node).
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

const enc = new TextEncoder();

function bodyOf(chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(c) {
      chunks.forEach((s) => c.enqueue(enc.encode(s)));
      c.close();
    },
  });
}

const delta = (text: string) => `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;

describe('readResponsesStream', () => {
  it('skips a malformed line and keeps reading what follows', async () => {
    const text: string[] = [];
    await readResponsesStream(bodyOf([delta('Hello'), 'data: {not json\n\n', delta(' world')]), {
      onTextDelta: (d) => text.push(d),
    });
    expect(text.join('')).toBe('Hello world');
  });

  it('joins an event split across chunks and ignores keep-alive pings', async () => {
    const full = delta('Split');
    const text: string[] = [];
    await readResponsesStream(bodyOf([': connected\n\n', full.slice(0, 12), full.slice(12), ': ping\n\n']), {
      onTextDelta: (d) => text.push(d),
    });
    expect(text.join('')).toBe('Split');
  });

  it('reports the keep-alive error event', async () => {
    const errors: string[] = [];
    await readResponsesStream(bodyOf([': connected\n\n', `data: ${JSON.stringify({ error: 'busy' })}\n\n`]), {
      onErrorEvent: (m) => errors.push(m),
    });
    expect(errors).toEqual(['busy']);
  });

  it('emits a tool call that arrives in one piece at the end', async () => {
    const calls: [string, string][] = [];
    const call = `data: ${JSON.stringify({
      choices: [
        {
          delta: { tool_calls: [{ index: 0, function: { name: 'open_page', arguments: '{"path":"/permits","label":"Open Permits"}' } }] },
          finish_reason: 'tool_calls',
        },
      ],
    })}\n\n`;
    await readResponsesStream(bodyOf([delta('See permits.'), call, 'data: [DONE]\n\n']), {
      onFunctionCall: (n, a) => calls.push([n, a]),
    });
    expect(calls).toEqual([['open_page', '{"path":"/permits","label":"Open Permits"}']]);
  });
});

describe('streamAssistant timeouts', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('gives up with a clear message when the stream goes silent', async () => {
    vi.useFakeTimers();
    // Sends one ping, then nothing, and only ends when the request is aborted.
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) => {
      const body = new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(enc.encode(': connected\n\n'));
          init.signal?.addEventListener('abort', () => c.error(new DOMException('aborted', 'AbortError')));
        },
      });
      return Promise.resolve(new Response(body, { status: 200 }));
    });

    const onError = vi.fn();
    const onDone = vi.fn();
    const run = streamAssistant([{ role: 'user', content: 'hi' }], '/', 'token', {
      onSources: () => {},
      onTextDelta: () => {},
      onAction: () => {},
      onDone,
      onError,
    });
    await vi.advanceTimersByTimeAsync(IDLE_TIMEOUT_MS + 100);
    await run;

    expect(onDone).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].message).toBe(TIMEOUT_MESSAGE);
  });

  it('stays silent when the rider stops it', async () => {
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) =>
      new Promise((_, reject) =>
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))),
      ),
    );
    const controller = new AbortController();
    const onError = vi.fn();
    const run = streamAssistant([{ role: 'user', content: 'hi' }], '/', 'token', {
      onSources: () => {},
      onTextDelta: () => {},
      onAction: () => {},
      onDone: () => {},
      onError,
      signal: controller.signal,
    });
    controller.abort();
    await run;
    expect(onError).not.toHaveBeenCalled();
  });
});
