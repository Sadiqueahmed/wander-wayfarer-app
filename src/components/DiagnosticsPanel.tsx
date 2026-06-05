import { useEffect, useMemo, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Activity, AlertTriangle, Trash2 } from "lucide-react";
import { getStoredVitals, getStoredErrors, clearObservability, type StoredMetric } from "@/lib/observability";

const ratingColor: Record<string, string> = {
  good: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  "needs-improvement": "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  poor: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

/**
 * Lightweight diagnostics drawer.
 * Open with Ctrl/Cmd + Shift + D. Displays Web Vitals samples and captured errors.
 */
const DiagnosticsPanel = () => {
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setTick((v) => v + 1), 1500);
    return () => clearInterval(t);
  }, [open]);

  const vitals = useMemo<StoredMetric[]>(() => getStoredVitals().slice().reverse(), [open, tick]);
  const errors = useMemo(() => getStoredErrors().slice().reverse(), [open, tick]);

  const latestByName = useMemo(() => {
    const map = new Map<string, StoredMetric>();
    for (const v of vitals) if (!map.has(v.name)) map.set(v.name, v);
    return Array.from(map.values());
  }, [vitals]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4" /> Diagnostics
          </SheetTitle>
          <SheetDescription>
            Local Web Vitals + error log. Toggle with{" "}
            <kbd className="px-1.5 py-0.5 rounded border text-[10px]">⌘/Ctrl + Shift + D</kbd>
          </SheetDescription>
        </SheetHeader>

        <Tabs defaultValue="vitals" className="mt-4">
          <TabsList className="grid grid-cols-2">
            <TabsTrigger value="vitals">Web Vitals ({latestByName.length})</TabsTrigger>
            <TabsTrigger value="errors">Errors ({errors.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="vitals" className="mt-3 space-y-2">
            {latestByName.length === 0 && (
              <p className="text-sm text-muted-foreground">No samples yet — interact with the page.</p>
            )}
            {latestByName.map((m) => (
              <div key={m.name} className="rounded-md border p-3 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">{m.name}</div>
                  <div className="text-xs text-muted-foreground">{m.url}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm tabular-nums">{m.value}{m.name === "CLS" ? "" : "ms"}</div>
                  <Badge className={`text-[10px] ${ratingColor[m.rating] || ""}`} variant="secondary">
                    {m.rating}
                  </Badge>
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="errors" className="mt-3 space-y-2">
            {errors.length === 0 && (
              <p className="text-sm text-muted-foreground">No errors captured. 🎉</p>
            )}
            {errors.map((e: any, i: number) => (
              <div key={i} className="rounded-md border p-3">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                  <span className="truncate">{e.message}</span>
                </div>
                <div className="text-[11px] text-muted-foreground mt-1">{e.url} · {e.at}</div>
                {e.stack && (
                  <pre className="mt-2 text-[10px] bg-muted rounded p-2 overflow-auto max-h-32">{e.stack}</pre>
                )}
              </div>
            ))}
          </TabsContent>
        </Tabs>

        <div className="mt-4 flex justify-end">
          <Button variant="outline" size="sm" onClick={() => { clearObservability(); setTick((v) => v + 1); }}>
            <Trash2 className="h-3.5 w-3.5 mr-2" /> Clear all
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default DiagnosticsPanel;