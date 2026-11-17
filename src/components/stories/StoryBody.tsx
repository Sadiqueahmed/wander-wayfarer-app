/** Renders a story's text (the safe markdown subset in lib/stories). No HTML is ever injected. */
import { Fragment, useMemo } from "react";
import { parseStory, splitBold } from "@/lib/stories";

function Inline({ text }: { text: string }) {
  return (
    <>
      {splitBold(text).map((part, i) =>
        i % 2 ? (
          <strong key={i} className="font-semibold text-foreground">
            {part}
          </strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

const StoryBody = ({ content }: { content: string }) => {
  const blocks = useMemo(() => parseStory(content), [content]);
  return (
    <div className="space-y-5 text-[1.0625rem] leading-[1.75] text-foreground/85">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "h2":
            return (
              <h2 key={i} className="pt-4 font-display text-2xl leading-snug text-foreground sm:text-3xl">
                <Inline text={b.text} />
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className="pt-2 text-lg font-semibold text-foreground">
                <Inline text={b.text} />
              </h3>
            );
          case "quote":
            return (
              <blockquote key={i} className="border-l-2 border-primary/50 pl-4 font-display text-xl italic text-foreground/90">
                <Inline text={b.text} />
              </blockquote>
            );
          case "ul":
          case "ol": {
            const List = b.type === "ul" ? "ul" : "ol";
            return (
              <List key={i} className={b.type === "ul" ? "list-disc space-y-1.5 pl-6" : "list-decimal space-y-1.5 pl-6"}>
                {b.items.map((item, j) => (
                  <li key={j}>
                    <Inline text={item} />
                  </li>
                ))}
              </List>
            );
          }
          case "img":
            return (
              <figure key={i} className="space-y-2">
                <img
                  src={b.src}
                  alt={b.alt}
                  loading="lazy"
                  decoding="async"
                  className="w-full rounded-xl bg-muted object-cover"
                />
                {b.alt && <figcaption className="text-center text-sm text-muted-foreground">{b.alt}</figcaption>}
              </figure>
            );
          case "hr":
            return <hr key={i} className="mx-auto w-24 border-border" />;
          default:
            return (
              <p key={i} className="break-words">
                <Inline text={b.text} />
              </p>
            );
        }
      })}
    </div>
  );
};

export default StoryBody;
