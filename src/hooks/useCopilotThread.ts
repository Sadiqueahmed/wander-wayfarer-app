import { useCallback, useEffect, useRef, useState } from "react";
import { streamCopilot, type CopilotMessage, type CopilotSuggestion } from "@/lib/streamCopilot";
import { bestStopOrder, orderKey, type StopOrderResult } from "@/lib/planner/stopOrder";
import type { Planner } from "@/components/planner/layout/types";
import type { AIItinerary, AIRecommendations, Waypoint } from "@/types";

/**
 * The co-pilot's one conversation. Free questions stream from `ai-copilot`;
 * the three actions (draft days, suggest stops, best stop order) post their
 * results into the same thread as cards, so a follow-up question can build on
 * them ("make day 2 shorter").
 */

type Status = "running" | "done" | "stopped" | "failed";

export type ThreadEntry =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "answer"; text: string; suggestions: CopilotSuggestion[]; status: Status }
  | { id: string; kind: "note"; text: string }
  | { id: string; kind: "days"; status: Status; itinerary: AIItinerary | null }
  | { id: string; kind: "ideas"; status: Status; data: AIRecommendations | null; added: string[] }
  | {
      id: string;
      kind: "order";
      before: Waypoint[];
      after: Waypoint[];
      beforeKm: number;
      afterKm: number;
      applied: boolean;
      /** Road km when the new order was applied, to compare once the route redraws. */
      roadKmBefore?: number;
    };

export type CopilotAction = "days" | "ideas" | "order";

export const ACTION_LABELS: Record<CopilotAction, string> = {
  days: "Draft my days",
  ideas: "Suggest stops",
  order: "Best stop order",
};

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${Date.now()}-${++seq}`;

const km = (n: number) => `${Math.round(n)} km`;
const names = (wps: Waypoint[]) => wps.map((w) => w.name).join(" → ");

/** What each entry tells the model on the next question. */
function toMessage(e: ThreadEntry): CopilotMessage | null {
  switch (e.kind) {
    case "user":
      return { role: "user", content: e.text };
    case "answer":
      return e.text.trim() ? { role: "assistant", content: e.text } : null;
    case "note":
      return { role: "assistant", content: e.text };
    case "days": {
      const days = e.itinerary?.days ?? [];
      if (!days.length) return { role: "assistant", content: "I couldn't draft the days that time." };
      const lines = days.map(
        (d, i) => `Day ${d.day_number ?? i + 1}: ${d.location ?? ""}${d.drive_distance_km ? ` (${Math.round(d.drive_distance_km)} km)` : ""}`,
      );
      return { role: "assistant", content: `I drafted a ${days.length}-day plan:\n${lines.join("\n")}` };
    }
    case "ideas": {
      const recs = e.data?.recommendations ?? [];
      if (!recs.length) return { role: "assistant", content: "I couldn't find stop ideas that time." };
      const added = e.added.length ? ` The rider added: ${e.added.join(", ")}.` : "";
      return { role: "assistant", content: `Stop ideas I suggested: ${recs.map((r) => `${r.name} (${r.state})`).join(", ")}.${added}` };
    }
    case "order":
      return {
        role: "assistant",
        content: `I suggested this stop order: ${names(e.after)} (${km(e.beforeKm)} → ${km(e.afterKm)} straight-line). ${
          e.applied ? "The rider applied it." : "The rider hasn't applied it."
        }`,
      };
  }
}

export function useCopilotThread(tp: Planner) {
  const [entries, setEntries] = useState<ThreadEntry[]>([]);
  const [busy, setBusy] = useState<"answer" | CopilotAction | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Read the latest plan inside async actions without re-creating them.
  const tpRef = useRef(tp);
  tpRef.current = tp;

  useEffect(() => () => abortRef.current?.abort(), []);

  const patch = useCallback(<K extends ThreadEntry["kind"]>(id: string, kind: K, change: Partial<Extract<ThreadEntry, { kind: K }>>) => {
    setEntries((prev) => prev.map((e) => (e.id === id && e.kind === kind ? ({ ...e, ...change } as ThreadEntry) : e)));
  }, []);

  const push = useCallback((...items: ThreadEntry[]) => setEntries((prev) => [...prev, ...items]), []);
  const note = useCallback((text: string) => push({ id: nextId("n"), kind: "note", text }), [push]);

  /* ---- free question ------------------------------------------- */
  const ask = useCallback(
    async (text: string) => {
      const question = text.trim();
      if (!question || busy) return;

      const userEntry: ThreadEntry = { id: nextId("u"), kind: "user", text: question };
      const answerId = nextId("a");
      const history = [...entries, userEntry].map(toMessage).filter((m): m is CopilotMessage => !!m);
      push(userEntry, { id: answerId, kind: "answer", text: "", suggestions: [], status: "running" });
      setBusy("answer");

      const controller = new AbortController();
      abortRef.current = controller;
      let text_ = "";
      let suggestions: CopilotSuggestion[] = [];

      await streamCopilot(history, tpRef.current.copilotContext, {
        signal: controller.signal,
        onTextDelta: (delta) => {
          text_ += delta;
          patch(answerId, "answer", { text: text_ });
        },
        onSuggestions: (more) => {
          suggestions = [...suggestions, ...more];
          patch(answerId, "answer", { suggestions });
        },
        onDone: () => {
          patch(answerId, "answer", {
            status: "done",
            text: text_.trim() || suggestions.length ? text_ : "I couldn't answer that. Try asking another way.",
          });
        },
        onError: (err) => {
          patch(answerId, "answer", { status: "failed", text: err.message || "The co-pilot is unavailable right now." });
        },
      });

      // streamCopilot returns quietly when stopped: keep what arrived.
      if (controller.signal.aborted) patch(answerId, "answer", { status: "stopped", text: text_ });
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(null);
    },
    [busy, entries, patch, push],
  );

  /* ---- draft days ---------------------------------------------- */
  const draftDays = useCallback(async () => {
    const plan = tpRef.current;
    push({ id: nextId("u"), kind: "user", text: ACTION_LABELS.days });
    const placed = plan.waypoints.filter((w) => w.lat !== 0 && w.lng !== 0);
    if (placed.length < 2) return note("Add a start and a destination in Route first, then I can draft the days.");
    // Only the start date is needed: without an end date the AI sizes the trip
    // from the route and its daily driving caps.
    const { startDate, endDate } = plan.tripData;
    if (!startDate) return note("Set your start date in Trip tools first (the end date is optional), so I can date the days.");
    if (endDate && endDate < startDate) return note("Your end date is before your start date. Fix it in Trip tools, then ask again.");

    const id = nextId("d");
    push({ id, kind: "days", status: "running", itinerary: null });
    setBusy("days");
    try {
      const itinerary = await plan.generateAIItinerary();
      if (itinerary) patch(id, "days", { status: "done", itinerary });
      else patch(id, "days", { status: "stopped", itinerary: tpRef.current.aiItinerary });
    } catch (err) {
      patch(id, "days", { status: "failed" });
      note(err instanceof Error && err.message ? err.message : "I couldn't draft the days. Try again in a moment.");
    } finally {
      setBusy(null);
    }
  }, [note, patch, push]);

  /* ---- stop ideas ---------------------------------------------- */
  const suggestStops = useCallback(async () => {
    push({ id: nextId("u"), kind: "user", text: ACTION_LABELS.ideas });
    const id = nextId("i");
    push({ id, kind: "ideas", status: "running", data: null, added: [] });
    setBusy("ideas");
    try {
      const data = await tpRef.current.getDestinationRecommendations();
      if (data?.recommendations?.length) patch(id, "ideas", { status: "done", data });
      else {
        patch(id, "ideas", { status: "failed" });
        note("I didn't find stop ideas for this trip. Try again, or ask me about a specific area.");
      }
    } catch (err) {
      patch(id, "ideas", { status: "failed" });
      note(err instanceof Error && err.message ? err.message : "I couldn't get stop ideas. Try again in a moment.");
    } finally {
      setBusy(null);
    }
  }, [note, patch, push]);

  /** Add a suggested place; the ideas card remembers what was added. */
  const addIdea = useCallback(
    async (entryId: string, name: string, near?: string) => {
      await tpRef.current.addStopByName(name, near);
      setEntries((prev) =>
        prev.map((e) => (e.id === entryId && e.kind === "ideas" && !e.added.includes(name) ? { ...e, added: [...e.added, name] } : e)),
      );
    },
    [],
  );

  /* ---- best stop order ----------------------------------------- */
  const reorderStops = useCallback(() => {
    push({ id: nextId("u"), kind: "user", text: ACTION_LABELS.order });
    const result = bestStopOrder(tpRef.current.waypoints);
    if (!result.ok) {
      const { reason, unplaced = [] } = result as Extract<StopOrderResult, { ok: false }>;
      if (reason === "no-ends") return note("Set a start and a destination in Route first.");
      if (reason === "too-few") return note("You need at least two stops between the start and the destination before the order matters.");
      return note(`Pick ${unplaced.join(", ")} from the map suggestions in Route first, so I know where ${unplaced.length > 1 ? "they are" : "it is"}.`);
    }
    if (!result.changed) return note(`Your stops are already in the shortest order (${km(result.beforeKm)} straight-line).`);
    push({
      id: nextId("o"),
      kind: "order",
      before: tpRef.current.waypoints,
      after: result.waypoints,
      beforeKm: result.beforeKm,
      afterKm: result.afterKm,
      applied: false,
    });
  }, [note, push]);

  /** Apply or undo a suggested order, but only if the route hasn't changed since. */
  const setOrderApplied = useCallback(
    (entryId: string, applied: boolean) => {
      const entry = entries.find((e) => e.id === entryId);
      if (!entry || entry.kind !== "order") return;
      const plan = tpRef.current;
      const expected = applied ? entry.before : entry.after;
      if (orderKey(plan.waypoints) !== orderKey(expected)) {
        note(applied ? "Your route changed since I suggested that order. Ask me again." : "Your route changed since then, so I can't undo that order.");
        return;
      }
      plan.setWaypoints(applied ? entry.after : entry.before);
      patch(entryId, "order", { applied, roadKmBefore: applied ? plan.routeData.distance || undefined : undefined });
    },
    [entries, note, patch],
  );

  const run = useCallback(
    (action: CopilotAction) => {
      if (busy) return;
      if (action === "days") void draftDays();
      else if (action === "ideas") void suggestStops();
      else reorderStops();
    },
    [busy, draftDays, suggestStops, reorderStops],
  );

  const stop = useCallback(() => {
    if (busy === "answer") abortRef.current?.abort();
    if (busy === "days") tpRef.current.abortItinerary();
  }, [busy]);

  const clear = useCallback(() => {
    if (!busy) setEntries([]);
  }, [busy]);

  return { entries, busy, ask, run, stop, clear, addIdea, setOrderApplied };
}

export type CopilotThread = ReturnType<typeof useCopilotThread>;
