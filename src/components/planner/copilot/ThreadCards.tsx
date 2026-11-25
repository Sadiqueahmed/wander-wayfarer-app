import { useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import { ArrowRight, CalendarDays, Check, FileCheck, Loader2, MapPin, Plus, Route, Scissors, ShieldAlert, TriangleAlert, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CopilotSuggestion } from "@/lib/streamCopilot";
import type { AIItinerary } from "@/types";
import type { ThreadEntry } from "@/hooks/useCopilotThread";

type Of<K extends ThreadEntry["kind"]> = Extract<ThreadEntry, { kind: K }>;

const Working = ({ label }: { label: string }) => (
  <span className="flex items-center gap-2 text-sm text-muted-foreground">
    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
    {label}
  </span>
);

/** The co-pilot's side of the thread. */
const Bubble = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn("max-w-[95%] rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3 text-sm", className)}>{children}</div>
);

export const UserBubble = ({ text }: { text: string }) => (
  <div className="flex justify-end">
    <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">{text}</div>
  </div>
);

export const NoteBubble = ({ text }: { text: string }) => <Bubble className="bg-muted/50 text-muted-foreground">{text}</Bubble>;

/* ---- free answer + one-tap changes ------------------------------ */

const suggestionIcon = (kind: CopilotSuggestion["kind"]) =>
  kind === "add_stop" ? MapPin : kind === "split_day" ? Scissors : kind === "replace_activity" ? Route : TriangleAlert;

interface AnswerProps {
  entry: Of<"answer">;
  onAddStop: (name: string) => Promise<unknown>;
  onSplitDay: (day: number) => void;
}

export const AnswerCard = ({ entry, onAddStop, onSplitDay }: AnswerProps) => {
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [working, setWorking] = useState<number | null>(null);

  const apply = async (s: CopilotSuggestion, i: number) => {
    if (s.kind === "add_stop" && s.place_name) {
      setWorking(i);
      try {
        await onAddStop(s.place_name);
        setDone((d) => ({ ...d, [i]: true }));
      } finally {
        setWorking(null);
      }
    } else if (s.kind === "split_day" && s.day_number) {
      onSplitDay(s.day_number);
      setDone((d) => ({ ...d, [i]: true }));
    }
  };

  return (
    <div className="space-y-2">
      <Bubble className={cn(entry.status === "failed" && "border-destructive/40 text-destructive")}>
        {entry.text ? (
          <div className="leading-relaxed [&_a]:underline [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p:last-child]:mb-0 [&_p]:mb-2 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
            <ReactMarkdown>{entry.text}</ReactMarkdown>
            {entry.status === "stopped" && <p className="text-muted-foreground">(stopped)</p>}
          </div>
        ) : entry.status === "running" ? (
          <Working label="Thinking…" />
        ) : (
          <span className="text-muted-foreground">Stopped.</span>
        )}
      </Bubble>
      {entry.suggestions.map((s, i) => {
        const Icon = suggestionIcon(s.kind);
        const action = s.kind === "add_stop" && s.place_name ? "Add to route" : s.kind === "split_day" && s.day_number ? `Split day ${s.day_number}` : null;
        return (
          <div key={i} className="ml-2 rounded-xl border border-border bg-background p-3">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {s.title}
            </p>
            <p className="mt-1 pl-6 text-xs text-muted-foreground">{s.reason}</p>
            {action && (
              <div className="mt-2 pl-6">
                <Button size="sm" variant="outline" disabled={done[i] || working === i} onClick={() => apply(s, i)}>
                  {working === i ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : done[i] ? <Check className="mr-1.5 h-3.5 w-3.5" /> : null}
                  {done[i] ? "Done" : action}
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

/* ---- drafted days ----------------------------------------------- */

interface DaysProps {
  entry: Of<"days">;
  /** The live, still-streaming plan for a running draft. */
  live: AIItinerary | null;
  onImport: (itinerary: AIItinerary) => void;
}

export const DaysCard = ({ entry, live, onImport }: DaysProps) => {
  const itinerary = entry.status === "running" ? live : entry.itinerary;
  const days = itinerary?.days ?? [];
  if (entry.status === "failed" && !days.length) return null;

  return (
    <Bubble className="w-full space-y-3">
      <p className="flex items-center gap-2 font-medium">
        <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" />
        {days.length ? `${days.length}-day draft` : "Drafting your days"}
        {entry.status === "stopped" && <span className="font-normal text-muted-foreground">(stopped)</span>}
      </p>
      {!days.length && entry.status === "running" && <Working label="Working out each day…" />}
      <ol className="space-y-2.5">
        {days.map((day, i) => (
          <li key={i} className="rounded-lg bg-muted/40 p-2.5">
            <p className="font-medium">
              Day {day.day_number ?? i + 1}
              {day.location ? `: ${day.location}` : ""}
              {day.drive_distance_km ? <span className="font-normal text-muted-foreground"> · {Math.round(day.drive_distance_km)} km</span> : null}
            </p>
            {(["morning", "afternoon", "evening"] as const).map((slot) =>
              day[slot]?.activity ? (
                <p key={slot} className="mt-0.5 text-xs text-muted-foreground">
                  <span className="capitalize text-foreground">{slot}</span> · {day[slot]!.activity}
                </p>
              ) : null,
            )}
            {day.accommodation?.suggestion && <p className="mt-0.5 text-xs text-muted-foreground"><span className="text-foreground">Stay</span> · {day.accommodation.suggestion}</p>}
            {day.permit_note && (
              <p className="mt-1 text-xs text-primary">
                <FileCheck className="mr-1 inline h-3 w-3" aria-hidden="true" />
                {day.permit_note}
              </p>
            )}
          </li>
        ))}
      </ol>
      {entry.status === "running" && days.length > 0 && <Working label="More days coming…" />}
      {itinerary?.tips?.length ? (
        <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
          {itinerary.tips.slice(0, 4).map((tip, i) => (
            <li key={i}>{tip}</li>
          ))}
        </ul>
      ) : null}
      {entry.status !== "running" && days.length > 0 && itinerary && (
        <Button size="sm" className="w-full" onClick={() => onImport(itinerary)}>
          Put these days in Days
          <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </Bubble>
  );
};

/* ---- stop ideas ------------------------------------------------- */

interface IdeasProps {
  entry: Of<"ideas">;
  onAdd: (name: string, near?: string) => Promise<void>;
}

export const IdeasCard = ({ entry, onAdd }: IdeasProps) => {
  const [adding, setAdding] = useState<string | null>(null);
  if (entry.status === "running") return <Bubble><Working label="Looking for stops along your route…" /></Bubble>;
  const recs = entry.data?.recommendations ?? [];
  if (!recs.length) return null;

  const add = async (name: string, near: string) => {
    setAdding(name);
    try {
      await onAdd(name, near);
    } finally {
      setAdding(null);
    }
  };

  return (
    <Bubble className="w-full space-y-2.5">
      <p className="flex items-center gap-2 font-medium">
        <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
        Stops worth a look
      </p>
      {recs.map((rec) => {
        const added = entry.added.includes(rec.name);
        const near = [rec.location, rec.state].filter(Boolean).join(", ");
        return (
          <div key={rec.name} className="rounded-lg bg-muted/40 p-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium">{rec.name}</p>
                <p className="text-xs text-muted-foreground">{near}</p>
              </div>
              <Button size="sm" variant="outline" className="shrink-0" disabled={added || adding === rec.name} onClick={() => add(rec.name, near)}>
                {adding === rec.name ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : added ? <Check className="mr-1 h-3.5 w-3.5" /> : <Plus className="mr-1 h-3.5 w-3.5" />}
                {added ? "Added" : "Add"}
              </Button>
            </div>
            {(rec.why_recommended || rec.description) && <p className="mt-1.5 text-xs">{rec.why_recommended || rec.description}</p>}
            <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
              {rec.best_time_to_visit && <span>Best: {rec.best_time_to_visit}</span>}
              {rec.permit_required && (
                <span className="inline-flex items-center gap-1">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  Permit needed
                </span>
              )}
            </p>
          </div>
        );
      })}
      {entry.data?.overall_tips?.length ? <p className="text-xs text-muted-foreground">{entry.data.overall_tips[0]}</p> : null}
    </Bubble>
  );
};

/* ---- stop order ------------------------------------------------- */

interface OrderProps {
  entry: Of<"order">;
  /** Current road distance, to show the real effect once the route redraws. */
  roadKm: number;
  onApply: (applied: boolean) => void;
}

export const OrderCard = ({ entry, roadKm, onApply }: OrderProps) => {
  const middle = entry.after.filter((w) => w.type === "waypoint");
  const saved = Math.round(entry.beforeKm - entry.afterKm);
  const roadChange = entry.applied && entry.roadKmBefore && roadKm && Math.round(roadKm) !== Math.round(entry.roadKmBefore);

  return (
    <Bubble className="w-full space-y-2.5">
      <p className="flex items-center gap-2 font-medium">
        <Route className="h-4 w-4 text-primary" aria-hidden="true" />
        A shorter order for your stops
      </p>
      <ol className="space-y-1 text-sm">
        {middle.map((w, i) => (
          <li key={w.id} className="flex gap-2">
            <span className="w-4 shrink-0 text-right text-muted-foreground tabular-nums">{i + 1}.</span>
            {w.name}
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">
        About {saved} km less as the crow flies ({Math.round(entry.beforeKm)} → {Math.round(entry.afterKm)} km). Hill roads don't run straight, so check the road
        distance after you apply it.
      </p>
      {roadChange ? (
        <p className="text-xs">
          Road distance: {Math.round(entry.roadKmBefore!)} → <span className="font-medium">{Math.round(roadKm)} km</span>
        </p>
      ) : null}
      {entry.applied ? (
        <Button size="sm" variant="outline" onClick={() => onApply(false)}>
          <Undo2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          Undo
        </Button>
      ) : (
        <Button size="sm" onClick={() => onApply(true)}>
          Use this order
        </Button>
      )}
    </Bubble>
  );
};
