import { describe, expect, it } from "vitest";
import { createSseTap, END_EVENT } from "../../../supabase/functions/_shared/sseTap";
import { readResponsesStream } from "../sseToolStream";

const ev = (choice: Record<string, unknown>) => `data: ${JSON.stringify({ choices: [{ index: 0, ...choice }] })}\n\n`;
const toolDelta = (args: string, name?: string) =>
  ev({ delta: { tool_calls: [{ index: 0, ...(name ? { id: "c1" } : {}), function: { ...(name ? { name } : {}), arguments: args } }] } });

const stream = (s: string) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(new TextEncoder().encode(s));
      c.close();
    },
  });

describe("createSseTap", () => {
  it("passes a text answer through but holds back the end markers", () => {
    const tap = createSseTap();
    const out = tap.push(ev({ delta: { content: "Hello" } }) + ev({ delta: {}, finish_reason: "stop" }) + "data: [DONE]\n\n") + tap.flush();
    expect(tap.sawText).toBe(true);
    expect(out).toContain('"content":"Hello"');
    expect(out).not.toContain("[DONE]");
    expect(out).not.toContain('"finish_reason":"stop"');
  });

  it("spots a tool-only answer, even split across chunks", () => {
    const tap = createSseTap();
    const raw = toolDelta('{"path":"/stays",', "open_page") + toolDelta('"label":"Open Stays"}') + ev({ delta: {}, finish_reason: "tool_calls" }) + "data: [DONE]\n\n";
    let out = "";
    for (let i = 0; i < raw.length; i += 7) out += tap.push(raw.slice(i, i + 7));
    out += tap.flush();
    expect(tap.sawText).toBe(false);
    expect(tap.toolCalls()).toEqual([{ name: "open_page", args: '{"path":"/stays","label":"Open Stays"}' }]);
    expect(out).not.toContain("[DONE]");
  });

  it("does not count whitespace as an answer", () => {
    const tap = createSseTap();
    tap.push(ev({ delta: { content: "\n" } }));
    expect(tap.sawText).toBe(false);
  });

  it("keeps comments and pings, and the client reads the button plus the follow-up text", async () => {
    const first = createSseTap();
    const second = createSseTap();
    const body =
      ": connected\n\n" +
      first.push(toolDelta('{"path":"/stays","label":"Open Stays"}', "open_page") + ev({ delta: {}, finish_reason: "stop" }) + "data: [DONE]\n\n") +
      second.push(ev({ delta: { content: "Try " } }) + ev({ delta: { content: "these stays." }, finish_reason: "stop" }) + "data: [DONE]\n\n") +
      END_EVENT;
    let text = "";
    const calls: string[] = [];
    await readResponsesStream(stream(body), {
      onTextDelta: (d) => (text += d),
      onFunctionCall: (name, args) => calls.push(`${name}:${args}`),
    });
    expect(text).toBe("Try these stays.");
    expect(calls).toEqual(['open_page:{"path":"/stays","label":"Open Stays"}']);
  });
});
