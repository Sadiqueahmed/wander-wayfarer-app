/**
 * PitStopMap — Community-pinned roadside stalls / cafes with crowd voting
 */
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Coffee, MapPin, Plus, ThumbsUp, Users, Utensils, Star, Clock, Soup, Beef, UtensilsCrossed, Store, Droplets } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const CATEGORIES = [
  { key: "chai-stall", label: "Chai & Snacks", icon: Coffee },
  { key: "food-stall", label: "Food Stall", icon: Soup },
  { key: "smoked-meat", label: "Smoked Meat / BBQ", icon: Beef },
  { key: "momos", label: "Momos", icon: UtensilsCrossed },
  { key: "dhaba", label: "Highway Dhaba", icon: Store },
  { key: "cafe", label: "Cafe", icon: Coffee },
  { key: "jhalmuri", label: "Jhalmuri / Chaat", icon: UtensilsCrossed },
  { key: "waterfall", label: "Waterfall", icon: Droplets },
];

const CROWD_OPTIONS = [
  { key: "peaceful", label: "Peaceful", dot: "bg-safe", color: "text-safe" },
  { key: "moderate", label: "Moderate", dot: "bg-amber-500", color: "text-primary" },
  { key: "crowded", label: "Crowded", dot: "bg-danger", color: "text-danger" },
];

function usePitStops() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const stopsQuery = useQuery({
    queryKey: ["pit-stops"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("pit_stops")
        .select("*")
        .order("upvotes", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const addStop = useMutation({
    mutationFn: async (stop: {
      name: string; description?: string; category: string;
      must_try?: string; lat: number; lng: number; state?: string; route_name?: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { error } = await (supabase as any).from("pit_stops").insert({ ...stop, user_id: user.id });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pit-stops"] });
      toast({ title: "Pit stop added!", description: "Thanks for sharing with the community." });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const voteCrowd = useMutation({
    mutationFn: async ({ pitStopId, status }: { pitStopId: string; status: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      await (supabase as any).from("pit_stop_votes").upsert(
        { pit_stop_id: pitStopId, user_id: user.id, vote_type: status },
        { onConflict: "pit_stop_id,user_id" }
      );
      await (supabase as any).from("pit_stops").update({
        crowd_status: status,
        crowd_updated_at: new Date().toISOString(),
      }).eq("id", pitStopId);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pit-stops"] }),
  });

  return { stopsQuery, addStop, voteCrowd };
}

const PitStopLayer = () => {
  const { stopsQuery, addStop, voteCrowd } = usePitStops();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({
    name: "", description: "", category: "chai-stall", must_try: "",
    lat: "", lng: "", state: "", route_name: "",
  });

  const stops = stopsQuery.data || [];

  const handleSubmit = () => {
    if (!form.name || !form.lat || !form.lng) return;
    addStop.mutate({
      ...form,
      lat: parseFloat(form.lat),
      lng: parseFloat(form.lng),
    }, {
      onSuccess: () => {
        setDialogOpen(false);
        setForm({ name: "", description: "", category: "chai-stall", must_try: "", lat: "", lng: "", state: "", route_name: "" });
      },
    });
  };

  return (
    <section className="py-16">
      <div className="container mx-auto px-4">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center">
              <Coffee className="h-5 w-5 text-amber-600" />
            </div>
            <h2 className="text-3xl font-bold">Chai & Maggi Pit-Stop Map</h2>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            The best part of a Northeast road trip is the roadside stalls. Pin your favorites and check real-time crowd status.
          </p>
        </div>

        <div className="flex justify-center mb-6">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" /> Pin a Pit Stop
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Add a Pit Stop</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g., Rani's Chai Corner" /></div>
                <div><Label>Category</Label>
                  <Select value={form.category} onValueChange={(v) => setForm(f => ({ ...f, category: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map(c => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>Must-Try Item</Label><Input value={form.must_try} onChange={(e) => setForm(f => ({ ...f, must_try: e.target.value }))} placeholder="e.g., Smoked pork with bamboo shoot" /></div>
                <div><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Why is this place special?" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Latitude *</Label><Input type="number" step="any" value={form.lat} onChange={(e) => setForm(f => ({ ...f, lat: e.target.value }))} placeholder="26.1445" /></div>
                  <div><Label>Longitude *</Label><Input type="number" step="any" value={form.lng} onChange={(e) => setForm(f => ({ ...f, lng: e.target.value }))} placeholder="91.7362" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>State</Label><Input value={form.state} onChange={(e) => setForm(f => ({ ...f, state: e.target.value }))} placeholder="Assam" /></div>
                  <div><Label>Route</Label><Input value={form.route_name} onChange={(e) => setForm(f => ({ ...f, route_name: e.target.value }))} placeholder="NH-37" /></div>
                </div>
                <Button onClick={handleSubmit} disabled={addStop.isPending || !form.name || !form.lat || !form.lng} className="w-full">
                  {addStop.isPending ? "Adding..." : "Add Pit Stop"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {stops.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Coffee className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No pit stops pinned yet</p>
            <p className="text-sm">Be the first to share your favorite roadside stall!</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl mx-auto">
            {stops.map((stop: any) => {
              const cat = CATEGORIES.find(c => c.key === stop.category);
              const crowd = CROWD_OPTIONS.find(c => c.key === stop.crowd_status);
              return (
                <Card key={stop.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {(() => { const CatIcon = cat?.icon ?? MapPin; return (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <CatIcon className="h-4 w-4" aria-hidden="true" />
                          </span>
                        ); })()}
                        <div>
                          <h3 className="font-semibold text-sm">{stop.name}</h3>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {stop.state || "Northeast"}{stop.route_name ? ` · ${stop.route_name}` : ""}
                          </p>
                        </div>
                      </div>
                      {stop.is_verified && (
                        <Badge variant="outline" className="text-[10px] gap-0.5 text-green-600 border-green-500/20">
                          <Star className="h-2.5 w-2.5" /> Verified
                        </Badge>
                      )}
                    </div>

                    {stop.must_try && (
                      <Badge className="bg-amber-500/10 text-amber-700 border-amber-500/20 gap-1 mb-2 text-xs">
                        <Utensils className="h-3 w-3" /> Must-try: {stop.must_try}
                      </Badge>
                    )}

                    {stop.description && (
                      <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{stop.description}</p>
                    )}

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className={`text-xs font-medium ${crowd?.color || "text-muted-foreground"}`}>
                          {crowd ? crowd.label : "Status unknown"}
                        </span>
                        {stop.crowd_updated_at && (
                          <span className="text-[10px] text-muted-foreground ml-1">
                            <Clock className="h-2.5 w-2.5 inline" /> {new Date(stop.crowd_updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1">
                        {CROWD_OPTIONS.map(opt => (
                          <Button
                            key={opt.key}
                            variant="ghost"
                            size="sm"
                            className={`h-6 w-6 p-0 text-xs ${stop.crowd_status === opt.key ? "ring-1 ring-primary" : ""}`}
                            title={`Mark as ${opt.label}`}
                            aria-label={`Mark as ${opt.label}`}
                            onClick={() => voteCrowd.mutate({ pitStopId: stop.id, status: opt.key })}
                          >
                            <span className={`h-2.5 w-2.5 rounded-full ${opt.dot}`} aria-hidden="true" />
                          </Button>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default PitStopLayer;
