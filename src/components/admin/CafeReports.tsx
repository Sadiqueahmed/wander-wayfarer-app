/**
 * Admin → Places → Cafe reports (R1.45). "Closed for good" answers wait here
 * until an admin checks them, and "Anything changed?" notes show what to fix.
 * "Open" and "Closed for now" answers already updated the cafe on their own.
 */
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { Check, Coffee, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { cafeKeys } from "@/hooks/useCafe";
import { CAFE_ANSWERS, CAFE_CHANGES } from "@/lib/cafes";
import { placePath } from "@/lib/places";

interface ReportRow {
  id: string;
  destination_id: string;
  answer: string;
  changes: string[];
  created_at: string;
  place: { name: string; slug: string; id: string } | null;
}

const answerLabel = (a: string) => CAFE_ANSWERS.find((x) => x.value === a)?.label ?? a;
const changeLabel = (c: string) => CAFE_CHANGES.find((x) => x.value === c)?.label ?? c;

function useCafeReports() {
  return useQuery({
    queryKey: ["admin", "cafe-reports"],
    queryFn: async (): Promise<ReportRow[]> => {
      const { data, error } = await supabase
        .from("cafe_reports")
        .select("id, destination_id, answer, changes, created_at, place:destinations(id, name, slug)")
        .or("answer.eq.closed_for_good,changes.neq.{}")
        .order("created_at", { ascending: false })
        .limit(100);
      // The cafe tables arrive with migration 20261231120000; before it, there's nothing to show.
      if (error) return [];
      return (data ?? []) as unknown as ReportRow[];
    },
  });
}

const CafeReports = () => {
  const qc = useQueryClient();
  const { data: reports = [] } = useCafeReports();

  const act = useMutation({
    mutationFn: async ({ report, close }: { report: ReportRow; close: boolean }) => {
      if (close) {
        const { error } = await supabase
          .from("cafe_details")
          .upsert({ destination_id: report.destination_id, status: "closed_for_good", updated_at: new Date().toISOString() });
        if (error) throw error;
        const { error: delError } = await supabase
          .from("cafe_reports")
          .delete()
          .eq("destination_id", report.destination_id)
          .eq("answer", "closed_for_good");
        if (delError) throw delError;
      } else {
        const { error, count } = await supabase.from("cafe_reports").delete({ count: "exact" }).eq("id", report.id);
        if (error) throw error;
        if (count === 0) throw new Error("Nothing changed. Your account may not have admin rights in the database yet.");
      }
    },
    onSuccess: (_, { close }) => {
      toast.success(close ? "Cafe marked closed for good. It's off every list." : "Report dismissed");
      void qc.invalidateQueries({ queryKey: ["admin", "cafe-reports"] });
      void qc.invalidateQueries({ queryKey: cafeKeys.all });
      void qc.invalidateQueries({ queryKey: ["explore", "places"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Action failed"),
  });

  if (!reports.length) return null;

  return (
    <section aria-labelledby="cafe-reports-title" className="space-y-3">
      <h2 id="cafe-reports-title" className="flex items-center gap-2 text-base font-semibold text-foreground">
        <Coffee className="h-4 w-4" aria-hidden="true" /> Cafe reports
      </h2>
      {reports.map((r) => {
        const closing = r.answer === "closed_for_good";
        return (
          <article key={r.id} className="space-y-2 rounded-2xl border border-foreground/10 bg-card p-4">
            <p className="text-sm text-foreground">
              {r.place ? (
                <Link to={placePath(r.place)} className="font-medium hover:underline">
                  {r.place.name}
                </Link>
              ) : (
                "A cafe"
              )}
              {" · "}
              {answerLabel(r.answer)}
            </p>
            {r.changes.length > 0 && (
              <p className="text-xs text-muted-foreground">Changed: {r.changes.map(changeLabel).join(", ")}</p>
            )}
            <p className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {closing && (
                <Button size="sm" disabled={act.isPending} onClick={() => act.mutate({ report: r, close: true })}>
                  <Check className="h-4 w-4" /> Mark closed for good
                </Button>
              )}
              <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate({ report: r, close: false })}>
                <X className="h-4 w-4" /> {closing ? "It's still open" : "Done"}
              </Button>
            </div>
          </article>
        );
      })}
    </section>
  );
};

export default CafeReports;
