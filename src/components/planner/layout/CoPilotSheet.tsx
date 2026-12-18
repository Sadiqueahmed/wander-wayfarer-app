import { useEffect, useRef, useState } from "react";
import { CalendarDays, MapPin, Route, Send, Square, Trash2, Navigation } from "lucide-react";
import { Sheet } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ACTION_LABELS, useCopilotThread, type CopilotAction } from "@/hooks/useCopilotThread";
import { AnswerCard, DaysCard, IdeasCard, NoteBubble, OrderCard, UserBubble } from "@/components/planner/copilot/ThreadCards";
import type { AIItinerary } from "@/types";
import type { Planner } from "./types";

const ACTIONS: { key: CopilotAction; icon: typeof Route; hint: string }[] = [
  { key: "days", icon: CalendarDays, hint: "A day-by-day plan for your dates" },
  { key: "ideas", icon: MapPin, hint: "Places on or near your route" },
  { key: "order", icon: Route, hint: "Visit your stops in the shortest order" },
];

const STARTERS: [string, string][] = [
  ["Is my pace safe?", "Is this plan realistic and safe to ride? Point out any day that's too long for hill roads."],
  ["Permits I need", "Which permits, ILPs and checkpoints do I need for this route, and where do I get them?"],
  ["Weather and road risks", "What are the landslide, road-closure and weather risks on this route for my dates, and what's the fallback?"],
  ["Make it cheaper", "How can I cut the cost of this trip without ruining it? Give specific swaps with ₹ numbers."],
];

interface Props {
  tp: Planner;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportDays: (itinerary: AIItinerary) => void;
  onSplitDay: (dayNumber: number) => void;
}

/**
 * One co-pilot conversation beside the plan. Ask anything, or tap an action
 * (draft days, suggest stops, best stop order); results land in the thread and
 * each has a one-tap way into the trip. The thread lives here, so it survives
 * closing and reopening the sheet.
 */
const CoPilotSheet = ({ tp, open, onOpenChange, onImportDays, onSplitDay }: Props) => {
  const thread = useCopilotThread(tp);
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const { entries, busy } = thread;

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [entries, open]);

  const send = (text: string) => {
    if (!text.trim() || busy) return;
    setInput("");
    void thread.ask(text);
  };

  const hasRoute = tp.waypoints.filter((w) => w.lat !== 0 && w.lng !== 0).length >= 2;

  const footer = (
    <div className="w-full space-y-2">
      {entries.length > 0 && (
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {ACTIONS.map(({ key, icon: Icon }) => (
            <Button key={key} type="button" size="sm" variant="outline" className="shrink-0 rounded-full" disabled={!!busy} onClick={() => thread.run(key)}>
              <Icon className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {ACTION_LABELS[key]}
            </Button>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          placeholder="Ask about your trip…"
          aria-label="Ask the co-pilot"
          rows={1}
          className="max-h-32 min-h-[44px] resize-none rounded-xl"
        />
        {busy === "answer" || busy === "days" ? (
          <Button type="button" variant="outline" className="h-11 w-11 shrink-0 rounded-xl p-0" onClick={thread.stop} aria-label="Stop">
            <Square className="h-4 w-4" />
          </Button>
        ) : (
          <Button type="button" className="h-11 w-11 shrink-0 rounded-xl p-0" disabled={!input.trim() || !!busy} onClick={() => send(input)} aria-label="Send">
            <Send className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Co-pilot"
      description="Ask about your trip, or let it draft days, suggest stops and sort your route."
      className="sm:max-w-lg"
      footer={footer}
    >
      {entries.length === 0 ? (
        <div className="space-y-5">
          {!hasRoute && (
            <p className="rounded-xl border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
              Add a start and a destination in Route first. The co-pilot works from your real route, dates and stops.
            </p>
          )}
          <div className="space-y-2">
            {ACTIONS.map(({ key, icon: Icon, hint }) => (
              <button
                key={key}
                type="button"
                onClick={() => thread.run(key)}
                className="flex w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/40"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium">{ACTION_LABELS[key]}</span>
                  <span className="block text-xs text-muted-foreground">{hint}</span>
                </span>
              </button>
            ))}
          </div>
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Or ask</p>
            <div className="flex flex-wrap gap-2">
              {STARTERS.map(([label, prompt]) => (
                <Button key={label} type="button" size="sm" variant="outline" className="rounded-full" onClick={() => send(prompt)}>
                  <Navigation className="mr-1.5 h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  {label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3" aria-live="polite">
          <div className="flex justify-end">
            <Button type="button" variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground" disabled={!!busy} onClick={thread.clear}>
              <Trash2 className="mr-1 h-3 w-3" aria-hidden="true" />
              Start over
            </Button>
          </div>
          {entries.map((e) => {
            switch (e.kind) {
              case "user":
                return <UserBubble key={e.id} text={e.text} />;
              case "note":
                return <NoteBubble key={e.id} text={e.text} />;
              case "answer":
                return <AnswerCard key={e.id} entry={e} onAddStop={tp.addStopByName} onSplitDay={onSplitDay} />;
              case "days":
                return <DaysCard key={e.id} entry={e} live={tp.aiItinerary} onImport={onImportDays} />;
              case "ideas":
                return <IdeasCard key={e.id} entry={e} onAdd={(name, near) => thread.addIdea(e.id, name, near)} />;
              case "order":
                return <OrderCard key={e.id} entry={e} roadKm={tp.routeData.distance || 0} onApply={(applied) => thread.setOrderApplied(e.id, applied)} />;
            }
          })}
          <div ref={endRef} />
        </div>
      )}
    </Sheet>
  );
};

export default CoPilotSheet;
