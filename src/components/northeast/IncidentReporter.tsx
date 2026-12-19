/**
 * IncidentReporter — a button that opens the road report form. Reports go to
 * road_reports and show under Road conditions on /road until they expire
 * (the server sets the expiry by type) or riders mark them cleared.
 */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ROAD_REPORTS_KEY } from "@/hooks/useRoadConditions";
import { shownForLabel } from "@/lib/roadReports";
import { locateForSos } from "@/lib/sos";
import {
  Plus,
  AlertTriangle,
  CloudFog,
  Construction,
  TreePine,
  XCircle,
  Send,
  MapPin,
  LocateFixed,
} from "lucide-react";

type IncidentType = "landslide" | "road_closure" | "heavy_fog" | "construction";

interface Incident {
  type: IncidentType;
  label: string;
  icon: typeof AlertTriangle;
  color: string;
  description: string;
  severity: string;
}

const INCIDENT_TYPES: Incident[] = [
  {
    type: "landslide",
    label: "Landslide",
    icon: TreePine,
    color: "bg-danger/10 border-danger/30 text-danger hover:bg-danger/20",
    description: "Road blocked or debris on road",
    severity: "critical",
  },
  {
    type: "road_closure",
    label: "Road Closure",
    icon: XCircle,
    color: "bg-danger/10 border-danger/30 text-danger hover:bg-danger/20",
    description: "Complete road blockage",
    severity: "critical",
  },
  {
    type: "heavy_fog",
    label: "Heavy Fog",
    icon: CloudFog,
    color: "bg-travel-warning/10 border-travel-warning/30 text-travel-warning hover:bg-travel-warning/20",
    description: "Visibility below 50m",
    severity: "high",
  },
  {
    type: "construction",
    label: "Construction",
    icon: Construction,
    color: "bg-earth/10 border-earth/30 text-earth hover:bg-earth/20",
    description: "Road work in progress",
    severity: "moderate",
  },
];

interface IncidentReporterProps {
  currentLocation?: string;
  /** Overrides the floating button's position/size classes. */
  buttonClassName?: string;
  /** Visible button text; without it the button is an icon-only floating action. */
  label?: string;
  /** "outline" where a bigger brand button already leads the screen (the app's Ride tab). */
  variant?: "default" | "outline";
}

const IncidentReporter = ({
  currentLocation,
  label,
  buttonClassName = "fixed fab-offset-2 right-4 md:right-6 z-40 h-12 w-12",
  variant = "default",
}: IncidentReporterProps) => {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<IncidentType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [routeName, setRouteName] = useState("");
  const [location, setLocation] = useState(currentLocation || "");
  const [description, setDescription] = useState("");
  const [spot, setSpot] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const addMyLocation = async () => {
    setLocating(true);
    setLocateError(null);
    try {
      const { lat, lng } = await locateForSos();
      setSpot({ lat, lng });
    } catch (err) {
      setLocateError(
        err === "denied"
          ? "Location is blocked for Ridgeloom. Type the place instead."
          : "Couldn't find your location. Type the place instead.",
      );
    } finally {
      setLocating(false);
    }
  };

  const handleSubmit = async () => {
    if (!selected) return;

    const incident = INCIDENT_TYPES.find(i => i.type === selected);
    if (!incident) return;

    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        toast({
          title: "Sign in required",
          description: "Please sign in to submit road reports.",
          variant: "destructive",
        });
        setSubmitting(false);
        return;
      }

      const { error } = await supabase.from('road_reports').insert({
        user_id: user.id,
        report_type: selected,
        route_name: routeName || currentLocation || "Unknown Route",
        location: location || currentLocation || "Unknown Location",
        description: description || incident.description,
        severity: incident.severity,
        lat: spot?.lat ?? null,
        lng: spot?.lng ?? null,
      });

      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ROAD_REPORTS_KEY, exact: true });

      setOpen(false);
      setSelected(null);
      setRouteName("");
      setLocation("");
      setDescription("");
      setSpot(null);
      toast({
        title: "Report shared",
        description: `Riders can see it under Road conditions on /road for ${shownForLabel(selected)}, or until they mark it cleared.`,
      });
    } catch (err) {
      console.error('Error submitting report:', err);
      toast({
        title: "Failed to submit",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const incident = INCIDENT_TYPES.find(i => i.type === selected);

  return (
    <>
      {/* Report button. Brand colour, not SOS red: red is kept for emergencies (R1.31d). */}
      <Button
        variant={variant}
        onClick={() => setOpen(true)}
        className={`${buttonClassName} rounded-full ${label ? "gap-2" : "p-0 shadow-lg"}`}
        title="Report a road issue"
        aria-label={label ? undefined : "Report a road issue"}
      >
        <Plus className={label ? "h-5 w-5" : "h-6 w-6"} aria-hidden="true" />
        {label}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-travel-warning" />
              Report a Road Issue
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {currentLocation && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted rounded-lg px-3 py-2">
                <MapPin className="h-4 w-4 flex-shrink-0 text-primary" />
                <span className="truncate">{currentLocation}</span>
              </div>
            )}

            <div className="space-y-2">
              <Input
                placeholder="Route/Pass name (e.g., Sela Pass)"
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
              />
              <Input
                placeholder="Location (e.g., Arunachal Pradesh)"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
              {spot ? (
                <p className="flex items-center gap-2 text-sm text-safe">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Your location will be added.
                  <button type="button" className="text-muted-foreground underline" onClick={() => setSpot(null)}>
                    Remove
                  </button>
                </p>
              ) : (
                <Button type="button" variant="outline" size="sm" className="h-9" onClick={addMyLocation} disabled={locating}>
                  <LocateFixed className="h-4 w-4" aria-hidden="true" />
                  {locating ? "Finding you…" : "Add my location (optional)"}
                </Button>
              )}
              {locateError && <p className="text-xs text-muted-foreground">{locateError}</p>}
            </div>

            <p className="text-sm text-muted-foreground">
              Select the type of road condition you're encountering:
            </p>

            <div className="grid grid-cols-2 gap-3">
              {INCIDENT_TYPES.map((inc) => {
                const Icon = inc.icon;
                const isSelected = selected === inc.type;
                return (
                  <button
                    key={inc.type}
                    onClick={() => setSelected(inc.type)}
                    className={`
                      rounded-xl border-2 p-3 text-left transition-all
                      ${isSelected
                        ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                        : `border ${inc.color}`
                      }
                    `}
                  >
                    <Icon className="h-5 w-5 mb-1.5" />
                    <p className="font-semibold text-xs">{inc.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{inc.description}</p>
                  </button>
                );
              })}
            </div>

            <Input
              placeholder="Additional details (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            {incident && (
              <div className="rounded-lg bg-muted p-3 flex items-center gap-2">
                <Badge variant="outline" className="text-xs">Reporting</Badge>
                <span className="text-sm font-medium">{incident.label}</span>
                {(routeName || currentLocation) && (
                  <span className="text-xs text-muted-foreground">on {routeName || currentLocation}</span>
                )}
              </div>
            )}

            <Button
              onClick={handleSubmit}
              disabled={!selected || submitting}
              className="w-full"
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Submitting…
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Send className="h-4 w-4" />
                  Submit Report
                </span>
              )}
            </Button>

            <p className="text-xs text-center text-muted-foreground">
              Reports are public. Fog shows for 6 hours, landslides and closures for 2 days, road work for 7 days. Riders can mark them cleared.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default IncidentReporter;
