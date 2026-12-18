import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ImagePlus, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendsOnEnter } from "@/lib/messages";

const MAX = 2000;
/** Show the counter only when it matters. */
const COUNT_FROM = 1800;

interface Props {
  /** Resolves false when sending failed, so the text (and photo) come back. */
  onSend: (text: string, photo: File | null) => Promise<boolean>;
  placeholder: string;
  /** Show the photo button (R3.3, once the database takes photos). */
  photos?: boolean;
}

const coarsePointer = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

/**
 * A text box that grows to about five lines. Enter sends on a keyboard;
 * Shift+Enter adds a line. With `photos`, a photo can go with the text (the
 * text then becomes its caption) or alone.
 */
const MessageComposer = ({ onSend, placeholder, photos = false }: Props) => {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photo) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const submit = async () => {
    const value = text.trim();
    const sending = photo;
    if (!value && !sending) return;
    setText("");
    setPhoto(null);
    ref.current?.focus();
    const ok = await onSend(value, sending);
    if (!ok) {
      setText((now) => (now ? now : value));
      if (sending) setPhoto((now) => now ?? sending);
    }
  };

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {preview && (
        <div className="relative w-fit">
          <img src={preview} alt="Photo to send" className="h-24 max-w-[60vw] rounded-xl border border-border object-cover" />
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="absolute -right-2 -top-2 h-8 w-8 rounded-full shadow"
            aria-label="Remove photo"
            onClick={() => setPhoto(null)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
      <div className="flex items-end gap-2">
      {photos && (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              e.target.value = "";
              if (f && f.type.startsWith("image/")) setPhoto(f);
            }}
          />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-11 w-11 flex-shrink-0 rounded-full text-muted-foreground"
            aria-label="Add a photo"
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus className="h-5 w-5" />
          </Button>
        </>
      )}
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
          placeholder={photo ? "Add a caption" : placeholder}
          aria-label="Message"
          enterKeyHint="send"
          className="block max-h-[140px] min-h-11 w-full resize-none rounded-3xl border border-border bg-background px-4 py-2.5 text-base leading-6 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring desk:text-sm"
        />
        {text.length >= COUNT_FROM && (
          <p className="mt-1 px-4 text-right text-xs tabular-nums text-muted-foreground">
            {text.length}/{MAX}
          </p>
        )}
      </div>
      <Button
        type="submit"
        size="icon"
        className="h-11 w-11 flex-shrink-0 rounded-full"
        aria-label="Send"
        disabled={!text.trim() && !photo}
      >
        <Send className="h-[18px] w-[18px]" />
      </Button>
      </div>
    </form>
  );
};

export default MessageComposer;
