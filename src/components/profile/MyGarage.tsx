import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Bike, Gauge, Save, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Garage {
  bikes: { name: string; type: string }[];
  km_logged: number;
}

interface MyGarageProps {
  userId: string;
}

const bikeTypes = ["Adventure", "Cruiser", "Sport", "Touring", "Café Racer", "Dual Sport", "Scrambler"];

const MyGarage = ({ userId }: MyGarageProps) => {
  const [garage, setGarage] = useState<Garage>({ bikes: [], km_logged: 0 });
  const [newBikeName, setNewBikeName] = useState("");
  const [newBikeType, setNewBikeType] = useState("Adventure");
  const [addKm, setAddKm] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadGarage();
  }, [userId]);

  const loadGarage = async () => {
    const { data } = await supabase
      .from("profiles")
      .select("preferences")
      .eq("user_id", userId)
      .maybeSingle();
    if (data?.preferences && typeof data.preferences === "object" && data.preferences !== null) {
      const prefs = data.preferences as Record<string, any>;
      if (prefs.garage) setGarage(prefs.garage);
    }
  };

  const saveGarage = async (updated: Garage) => {
    setSaving(true);
    const { data: existing } = await supabase
      .from("profiles")
      .select("preferences")
      .eq("user_id", userId)
      .maybeSingle();

    const currentPrefs = (existing?.preferences && typeof existing.preferences === "object") ? existing.preferences as Record<string, any> : {};

    const garageJson = {
      bikes: updated.bikes.map(b => ({ name: b.name, type: b.type })),
      km_logged: updated.km_logged,
    };

    const { error } = await supabase
      .from("profiles")
      .update({ preferences: { ...currentPrefs, garage: garageJson } as any })
      .eq("user_id", userId);

    setSaving(false);
    if (error) {
      toast.error("Failed to save garage");
    } else {
      setGarage(updated);
      toast.success("Garage updated");
    }
  };

  const addBike = () => {
    if (!newBikeName.trim()) return;
    const updated = { ...garage, bikes: [...garage.bikes, { name: newBikeName.trim(), type: newBikeType }] };
    saveGarage(updated);
    setNewBikeName("");
  };

  const removeBike = (index: number) => {
    const updated = { ...garage, bikes: garage.bikes.filter((_, i) => i !== index) };
    saveGarage(updated);
  };

  const logKm = () => {
    const km = parseInt(addKm);
    if (!km || km <= 0) return;
    const updated = { ...garage, km_logged: garage.km_logged + km };
    saveGarage(updated);
    setAddKm("");
  };

  const kmBadge = garage.km_logged >= 10000 ? "Legend" :
                  garage.km_logged >= 5000 ? "Veteran" :
                  garage.km_logged >= 1000 ? "Explorer" :
                  garage.km_logged >= 100 ? "Rookie" : "New rider";

  return (
    <div className="space-y-6">
      {/* KM Stats */}
      <Card className="bg-card border-primary/20">
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-4">
              <div className="shrink-0 p-3 rounded-xl bg-primary/20">
                <Gauge className="h-8 w-8 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Kilometers Logged</p>
                <p className="text-2xl sm:text-3xl font-bold tabular-nums text-primary">{garage.km_logged.toLocaleString("en-IN")} km</p>
              </div>
            </div>
            <Badge className="bg-primary text-primary-foreground font-bold text-sm px-3 py-1">
              {kmBadge}
            </Badge>
          </div>
          <div className="flex items-center gap-2 mt-4">
            <Input
              type="number"
              placeholder="Add km..."
              value={addKm}
              onChange={e => setAddKm(e.target.value)}
              className="w-32 bg-background/10 border-border/30"
            />
            <Button size="sm" onClick={logKm} className="bg-primary hover:opacity-90 text-primary-foreground font-bold gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Log KM
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* My Bikes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bike className="h-5 w-5 text-primary" />
            My Bikes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {garage.bikes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No bikes added yet. Add your machine below!</p>
          ) : (
            <div className="space-y-2">
              {garage.bikes.map((bike, i) => (
                <div key={i} className="flex items-center justify-between gap-2 p-3 rounded-lg border bg-muted/30">
                  <div className="flex min-w-0 items-center gap-3">
                    <Bike className="h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate font-medium">{bike.name}</span>
                    <Badge variant="outline" className="shrink-0 text-xs">{bike.type}</Badge>
                  </div>
                  <Button variant="ghost" size="sm" className="shrink-0" aria-label={`Remove ${bike.name}`} onClick={() => removeBike(i)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Phones: name on its own line, then type + Add. One row from sm up. */}
          <div className="grid grid-cols-[1fr_auto] items-end gap-2 pt-2 border-t sm:flex">
            <div className="col-span-2 sm:col-span-1 sm:flex-1">
              <Label className="text-xs">Bike Name</Label>
              <Input value={newBikeName} onChange={e => setNewBikeName(e.target.value)} placeholder="e.g., RE Himalayan 450" />
            </div>
            <div className="sm:w-36">
              <Label className="text-xs">Type</Label>
              <select value={newBikeType} onChange={e => setNewBikeType(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {bikeTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <Button onClick={addBike} disabled={saving || !newBikeName.trim()} className="gap-1.5">
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default MyGarage;
