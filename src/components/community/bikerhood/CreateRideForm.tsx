import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Bike, Plus, X, CloudRain } from "lucide-react";
import { useRidePlans } from "@/hooks/useRidePlans";

const vehicleOptions = [
  "Royal Enfield", "Adventure Bike", "Sport Bike", "Cruiser",
  "Touring", "Scrambler", "Dual Sport", "Café Racer"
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
  const [isRainReady, setIsRainReady] = useState(false);

  const handleSubmit = () => {
    if (!title.trim() || !route.trim() || !rideDate) return;
    createRide.mutate({
      title: title.trim(),
      route: route.trim(),
      description: description.trim() || undefined,
      ride_date: rideDate,
      difficulty,
      max_riders: parseInt(maxRiders) || 10,
      vehicle_tags: vehicleTags,
      is_rain_ready: isRainReady,
    }, {
      onSuccess: () => {
        setOpen(false);
        setTitle(""); setRoute(""); setDescription(""); setRideDate("");
        setDifficulty("moderate"); setMaxRiders("10"); setVehicleTags([]); setIsRainReady(false);
      }
    });
  };

  const toggleTag = (tag: string) => {
    setVehicleTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-orange-600 hover:bg-orange-700 text-white">
          <Plus className="h-4 w-4" />
          Create a Ride
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bike className="h-5 w-5 text-orange-500" />
            Create a Ride
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div>
            <Label>Ride Title *</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Dawn Patrol to Shillong Peak" />
          </div>
          <div>
            <Label>Route *</Label>
            <Input value={route} onChange={e => setRoute(e.target.value)} placeholder="Guwahati → Nongpoh → Shillong" />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Road conditions, stops, vibe..." rows={3} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Ride Date *</Label>
              <Input type="date" value={rideDate} onChange={e => setRideDate(e.target.value)} />
            </div>
            <div>
              <Label>Max Riders</Label>
              <Input type="number" min="2" max="50" value={maxRiders} onChange={e => setMaxRiders(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Difficulty</Label>
            <Select value={difficulty} onValueChange={setDifficulty}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="easy">🟢 Easy</SelectItem>
                <SelectItem value="moderate">🟡 Moderate</SelectItem>
                <SelectItem value="hard">🟠 Hard</SelectItem>
                <SelectItem value="extreme">🔴 Extreme</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Vehicle Tags</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {vehicleOptions.map(tag => (
                <Badge
                  key={tag}
                  variant={vehicleTags.includes(tag) ? "default" : "outline"}
                  className="cursor-pointer select-none"
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                  {vehicleTags.includes(tag) && <X className="h-3 w-3 ml-1" />}
                </Badge>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
            <CloudRain className="h-5 w-5 text-blue-500" />
            <div className="flex-1">
              <Label className="text-sm font-medium">Rain-Ready Ride 🌧️</Label>
              <p className="text-xs text-muted-foreground">Monsoon warriors only!</p>
            </div>
            <Switch checked={isRainReady} onCheckedChange={setIsRainReady} />
          </div>
          <Button onClick={handleSubmit} disabled={createRide.isPending || !title || !route || !rideDate} className="w-full bg-orange-600 hover:bg-orange-700 text-white">
            {createRide.isPending ? "Creating..." : "🏍️ Start the Pack"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CreateRideForm;
