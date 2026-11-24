import { useLayoutEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendsOnEnter } from "@/lib/messages";

const MAX = 2000;
/** Show the counter only when it matters. */
const COUNT_FROM = 1800;

interface Props {
  /** Resolves false when sending failed, so the text comes back. */
  onSend: (text: string) => Promise<boolean>;
  placeholder: string;
}

const coarsePointer = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

/** A text box that grows to about five lines. Enter sends on a keyboard; Shift+Enter adds a line. */
const MessageComposer = ({ onSend, placeholder }: Props) => {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const submit = async () => {
    const value = text.trim();
    if (!value) return;
    setText("");
    ref.current?.focus();
    const ok = await onSend(value);
    if (!ok) setText((now) => (now ? now : value));
  };

  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="min-w-0 flex-1">
        <textarea
          ref={ref}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MAX))}
          onKeyDown={(e) => {
            if (sendsOnEnter({ key: e.key, shiftKey: e.shiftKey, isComposing: e.nativeEvent.isComposing }, coarsePointer())) {
              e.preventDefault();
              void submit();
            }
          }}
          placeholder={placeholder}
          aria-label="Message"
          enterKeyHint="send"
          className="block max-h-[140px] min-h-11 w-full resize-none rounded-3xl border border-border bg-background px-4 py-2.5 text-base leading-6 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring desk:text-sm"
        />
        {text.length >= COUNT_FROM && (
          <p className="mt-1 px-4 text-right text-[11px] tabular-nums text-muted-foreground">
            {text.length}/{MAX}
          </p>
        )}
      </div>
      <Button
        type="submit"
        size="icon"
        className="h-11 w-11 flex-shrink-0 rounded-full"
        aria-label="Send"
        disabled={!text.trim()}
      >
        <Send className="h-[18px] w-[18px]" />
      </Button>
    </form>
  );
};

export default MessageComposer;
