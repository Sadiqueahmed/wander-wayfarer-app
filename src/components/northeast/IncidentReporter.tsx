/**
 * IncidentReporter — Floating button for crowdsourced road issue reporting.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  AlertTriangle,
  CloudFog,
  Construction,
  TreePine,
  XCircle,
  Send,
  MapPin,
} from "lucide-react";

type IncidentType = "landslide" | "road_closure" | "heavy_fog" | "construction";

interface Incident {
  type: IncidentType;
  label: string;
  icon: typeof AlertTriangle;
  color: string;
  description: string;
}

const INCIDENT_TYPES: Incident[] = [
  {
    type: "landslide",
    label: "Landslide",
    icon: TreePine,
    color: "bg-danger/10 border-danger/30 text-danger hover:bg-danger/20",
    description: "Road blocked or debris on road",
  },
  {
    type: "road_closure",
    label: "Road Closure",
    icon: XCircle,
    color: "bg-danger/10 border-danger/30 text-danger hover:bg-danger/20",
    description: "Complete road blockage",
  },
  {
    type: "heavy_fog",
    label: "Heavy Fog",
    icon: CloudFog,
    color: "bg-travel-warning/10 border-travel-warning/30 text-travel-warning hover:bg-travel-warning/20",
    description: "Visibility below 50m",
  },
  {
    type: "construction",
    label: "Construction",
    icon: Construction,
    color: "bg-earth/10 border-earth/30 text-earth hover:bg-earth/20",
    description: "Road work in progress",
  },
];

interface IncidentReporterProps {
  currentLocation?: string;
}

const IncidentReporter = ({ currentLocation }: IncidentReporterProps) => {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<IncidentType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!selected) return;
    setSubmitting(true);
    await new Promise(r => setTimeout(r, 800)); // Simulated API call
    setSubmitting(false);
    setOpen(false);
    setSelected(null);
    toast({
      title: "📍 Report Submitted",
      description: "Thank you! Other travellers on this route have been notified.",
    });
  };

  const incident = INCIDENT_TYPES.find(i => i.type === selected);

  return (
    <>
      {/* Floating report button */}
      <Button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-40 h-14 w-14 rounded-full shadow-lg bg-danger hover:bg-danger/90 text-white p-0"
        title="Report a Road Issue"
      >
        <Plus className="h-6 w-6" />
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

            {incident && (
              <div className="rounded-lg bg-muted p-3 flex items-center gap-2">
                <Badge variant="outline" className="text-xs">Reporting</Badge>
                <span className="text-sm font-medium">{incident.label}</span>
                {currentLocation && <span className="text-xs text-muted-foreground">near {currentLocation}</span>}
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
              Reports are anonymous and shared with all travellers on this route.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default IncidentReporter;
