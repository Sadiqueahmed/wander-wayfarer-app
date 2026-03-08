import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Bike, Plus, X, CloudRain, Mountain } from "lucide-react";
import { useRidePlans } from "@/hooks/useRidePlans";

const vehicleOptions = [
  "RE Himalayan", "RE Classic 350", "KTM 390 Adventure", "KTM Duke 390",
  "Royal Enfield", "Adventure Bike", "Sport Bike", "Cruiser",
  "Touring", "Scrambler", "Dual Sport", "Café Racer"
];

const terrainOptions = [
  "Tarmac", "Off-road", "Slush", "Gravel", "River Crossing",
  "Mountain Pass", "River-Side Trail", "Secret Trail"
];

const CreateRideForm = () => {
  const { createRide } = useRidePlans();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [route, setRoute] = useState("");
  const [description, setDescription] = useState("");
  const [rideDate, setRideDate] = useState("");
  const [difficulty, setDifficulty] = useState("moderate");
  const [maxRiders, setMaxRiders] = useState("10");
  const [vehicleTags, setVehicleTags] = useState<string[]>([]);
  const [terrainTags, setTerrainTags] = useState<string[]>([]);
  const [isRainReady, setIsRainReady] = useState(false);

  // Auto-detect Rain-Ready based on date (June–September)
  const handleDateChange = (val: string) => {
    setRideDate(val);
    if (val) {
      const month = new Date(val).getMonth(); // 0-indexed
      setIsRainReady(month >= 5 && month <= 8);
    }
  };

  const handleSubmit = () => {
    if (!title.trim() || !route.trim() || !rideDate) return;
    createRide.mutate({
      title: title.trim(),
      route: route.trim(),
      description: description.trim() || undefined,
      ride_date: rideDate,
      difficulty,
      max_riders: parseInt(maxRiders) || 10,
      vehicle_tags: [...vehicleTags, ...terrainTags.map(t => `terrain:${t}`)],
      is_rain_ready: isRainReady,
    }, {
      onSuccess: () => {
        setOpen(false);
        setTitle(""); setRoute(""); setDescription(""); setRideDate("");
        setDifficulty("moderate"); setMaxRiders("10"); setVehicleTags([]);
        setTerrainTags([]); setIsRainReady(false);
      }
    });
  };

  const toggleTag = (tag: string, list: string[], setter: (v: string[]) => void) => {
    setter(list.includes(tag) ? list.filter(t => t !== tag) : [...list, tag]);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-neon-orange hover:opacity-90 text-asphalt font-bold">
          <Plus className="h-4 w-4" />
          Create a Ride
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-asphalt text-asphalt-foreground border-neon-orange/30">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-neon-orange">
            <Bike className="h-5 w-5" />
            Create a Ride
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div>
            <Label className="text-neon-orange text-xs uppercase tracking-wide">Ride Title *</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Dawn Patrol to Shillong Peak" className="bg-background/10 border-border/30" />
          </div>
          <div>
            <Label className="text-neon-orange text-xs uppercase tracking-wide">Route *</Label>
            <Input value={route} onChange={e => setRoute(e.target.value)} placeholder="Guwahati → Nongpoh → Shillong" className="bg-background/10 border-border/30" />
          </div>
          <div>
            <Label className="text-neon-orange text-xs uppercase tracking-wide">Description</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Road conditions, stops, vibe..." rows={3} className="bg-background/10 border-border/30" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-neon-orange text-xs uppercase tracking-wide">Ride Date *</Label>
              <Input type="date" value={rideDate} onChange={e => handleDateChange(e.target.value)} className="bg-background/10 border-border/30" />
            </div>
            <div>
              <Label className="text-neon-orange text-xs uppercase tracking-wide">Max Riders</Label>
              <Input type="number" min="2" max="50" value={maxRiders} onChange={e => setMaxRiders(e.target.value)} className="bg-background/10 border-border/30" />
            </div>
          </div>
          <div>
            <Label className="text-neon-orange text-xs uppercase tracking-wide">Difficulty</Label>
            <Select value={difficulty} onValueChange={setDifficulty}>
              <SelectTrigger className="bg-background/10 border-border/30"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="easy">🟢 Easy</SelectItem>
                <SelectItem value="moderate">🟡 Moderate</SelectItem>
                <SelectItem value="hard">🟠 Pro</SelectItem>
                <SelectItem value="extreme">🔴 Extreme</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-neon-orange text-xs uppercase tracking-wide">Machine Tag</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {vehicleOptions.map(tag => (
                <Badge
                  key={tag}
                  variant={vehicleTags.includes(tag) ? "default" : "outline"}
                  className={`cursor-pointer select-none text-xs ${vehicleTags.includes(tag) ? "bg-neon-orange text-asphalt" : "border-border/40 hover:border-neon-orange/60"}`}
                  onClick={() => toggleTag(tag, vehicleTags, setVehicleTags)}
                >
                  {tag}
                  {vehicleTags.includes(tag) && <X className="h-3 w-3 ml-1" />}
                </Badge>
              ))}
            </div>
          </div>
          <div>
            <Label className="text-neon-lime text-xs uppercase tracking-wide flex items-center gap-1.5">
              <Mountain className="h-3.5 w-3.5" /> Terrain Type
            </Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {terrainOptions.map(tag => (
                <Badge
                  key={tag}
                  variant={terrainTags.includes(tag) ? "default" : "outline"}
                  className={`cursor-pointer select-none text-xs ${terrainTags.includes(tag) ? "bg-neon-lime text-asphalt" : "border-border/40 hover:border-neon-lime/60"}`}
                  onClick={() => toggleTag(tag, terrainTags, setTerrainTags)}
                >
                  {tag}
                  {terrainTags.includes(tag) && <X className="h-3 w-3 ml-1" />}
                </Badge>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-neon-cyan/10 border border-neon-cyan/20">
            <CloudRain className="h-5 w-5 text-neon-cyan" />
            <div className="flex-1">
              <Label className="text-sm font-medium">Rain-Ready Ride 🌧️</Label>
              <p className="text-xs text-muted-foreground">Auto-set for June–September dates</p>
            </div>
            <Switch checked={isRainReady} onCheckedChange={setIsRainReady} />
          </div>
          <Button onClick={handleSubmit} disabled={createRide.isPending || !title || !route || !rideDate}
            className="w-full bg-neon-orange hover:opacity-90 text-asphalt font-bold">
            {createRide.isPending ? "Creating..." : "🏍️ Start the Pack"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CreateRideForm;
