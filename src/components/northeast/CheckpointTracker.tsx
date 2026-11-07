/**
 * CheckpointTracker — Inter-state border crossing guidance
 * Shows document checklists, avg wait times, and Gate vs Online poll
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileCheck, MapPin, Clock, AlertTriangle, ChevronRight, CheckCircle2, Search, ArrowRight, Shield, Building2, Laptop } from "lucide-react";

interface Checkpoint {
  id: string;
  name: string;
  from_state: string;
  to_state: string;
  lat: number;
  lng: number;
  documents_required: string[];
  avg_wait_minutes: number;
  tips: string | null;
  is_active: boolean;
}

function useCheckpoints() {
  return useQuery({
    queryKey: ["border-checkpoints"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("border_checkpoints")
        .select("*")
        .eq("is_active", true)
        .order("from_state", { ascending: true });
      if (error) throw error;
      return (data || []) as Checkpoint[];
    },
  });
}

const CheckpointTracker = () => {
  const { data: checkpoints, isLoading } = useCheckpoints();
  const [search, setSearch] = useState("");
  const [gateVsOnline, setGateVsOnline] = useState<Record<string, "gate" | "online">>({});

  const filtered = (checkpoints || []).filter(cp =>
    !search || cp.name.toLowerCase().includes(search.toLowerCase()) ||
    cp.from_state.toLowerCase().includes(search.toLowerCase()) ||
    cp.to_state.toLowerCase().includes(search.toLowerCase())
  );

  const getWaitColor = (mins: number) => {
    if (mins <= 15) return "text-green-600 bg-green-500/10";
    if (mins <= 30) return "text-amber-600 bg-amber-500/10";
    return "text-red-600 bg-red-500/10";
  };

  return (
    <section className="py-16 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <FileCheck className="h-5 w-5 text-primary" />
            </div>
            <h2 className="text-3xl font-bold">Border Checkpoint Tracker</h2>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Know exactly what documents to carry and how long you'll wait at each inter-state checkpoint
          </p>
        </div>

        <div className="max-w-lg mx-auto mb-8 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by checkpoint name or state..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">Loading checkpoints...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <FileCheck className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No checkpoints found</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4 max-w-5xl mx-auto">
            {filtered.map((cp) => (
              <Card key={cp.id} className="overflow-hidden hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  {/* Header */}
                  <div className="flex items-center gap-2 mb-3">
                    <Badge variant="secondary" className="text-xs">{cp.from_state}</Badge>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                    <Badge variant="secondary" className="text-xs">{cp.to_state}</Badge>
                    <Badge className={`ml-auto text-xs ${getWaitColor(cp.avg_wait_minutes)}`}>
                      <Clock className="h-3 w-3 mr-1" />
                      ~{cp.avg_wait_minutes} min wait
                    </Badge>
                  </div>

                  <h3 className="font-bold text-base mb-1 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-primary" />
                    {cp.name}
                  </h3>

                  {/* Documents checklist */}
                  <div className="mt-3 space-y-1.5">
                    <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                      <Shield className="h-3 w-3" /> Documents Required:
                    </p>
                    {cp.documents_required.map((doc, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                        <span>{doc}</span>
                      </div>
                    ))}
                  </div>

                  {/* Tips */}
                  {cp.tips && (
                    <div className="mt-3 p-3 rounded-lg bg-amber-500/5 border border-amber-500/10">
                      <p className="text-xs flex items-start gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">{cp.tips}</span>
                      </p>
                    </div>
                  )}

                  {/* Gate vs Online Poll */}
                  {cp.from_state !== cp.to_state && cp.documents_required.some(d => d.includes("ILP")) && (
                    <div className="mt-3 pt-3 border-t">
                      <p className="text-xs font-medium mb-2">Which is faster right now?</p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={gateVsOnline[cp.id] === "gate" ? "default" : "outline"}
                          className="flex-1 text-xs h-8"
                          onClick={() => setGateVsOnline(prev => ({ ...prev, [cp.id]: "gate" }))}
                        >
                          <Building2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" />ILP at the gate
                        </Button>
                        <Button
                          size="sm"
                          variant={gateVsOnline[cp.id] === "online" ? "default" : "outline"}
                          className="flex-1 text-xs h-8"
                          onClick={() => setGateVsOnline(prev => ({ ...prev, [cp.id]: "online" }))}
                        >
                          <Laptop className="h-3.5 w-3.5 mr-1" aria-hidden="true" />ILP online
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Actual vs Google time disclaimer */}
        <div className="max-w-3xl mx-auto mt-8 p-4 rounded-lg bg-primary/5 border border-primary/10 text-center">
          <p className="text-sm text-muted-foreground">
            <Clock className="h-4 w-4 inline mr-1 text-primary" />
            <strong>Actual Travel Time Tip:</strong> Northeast roads typically add 30-50% to Google Maps estimates due to terrain, checkpoints, and convoy restrictions.
            Budget <strong>1.5x the Google estimate</strong> for mountain routes.
          </p>
        </div>
      </div>
    </section>
  );
};

export default CheckpointTracker;
