import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { FolderOpen, Plus, ChevronRight } from "lucide-react";
import { SectionLoader } from "@/components/ui/spinner";

interface TripManagementPanelProps {
  user: any;
  currentTripId: string | null;
  hasUnsavedChanges: boolean;
  autoSaveEnabled: boolean;
  setAutoSaveEnabled: (v: boolean) => void;
  showLoadDialog: boolean;
  setShowLoadDialog: (v: boolean) => void;
  trips: any[];
  tripsLoading: boolean;
  /** Put this trip away (it stays in your trips) and start an empty plan. */
  onStartNew: () => void;
  /** Plan has something in it. */
  canStartNew: boolean;
  onLoadTrip: (trip: any) => void;
}

export default function TripManagementPanel({
  user,
  currentTripId,
  hasUnsavedChanges,
  autoSaveEnabled,
  setAutoSaveEnabled,
  showLoadDialog,
  setShowLoadDialog,
  trips,
  tripsLoading,
  onStartNew,
  canStartNew,
  onLoadTrip,
}: TripManagementPanelProps) {
  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      <div className="p-4 border-b border-border/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-brand flex items-center justify-center">
              <FolderOpen className="h-4 w-4 text-white" />
            </div>
            <span className="font-semibold text-sm">Trip Manager</span>
          </div>
          {hasUnsavedChanges && currentTripId && (
            <Badge variant="secondary" className="text-xs animate-pulse-glow bg-brand/10 text-primary border-brand/20">
              Unsaved
            </Badge>
          )}
        </div>
      </div>
      <div className="p-4 space-y-3">
        {user && (
          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/30">
            <Label htmlFor="auto-save" className="text-xs cursor-pointer text-muted-foreground">
              Auto-save
            </Label>
            <Switch
              id="auto-save"
              checked={autoSaveEnabled}
              onCheckedChange={setAutoSaveEnabled}
            />
          </div>
        )}

        <div>
          <Button
            onClick={onStartNew}
            disabled={!canStartNew}
            variant="outline"
            className="w-full rounded-xl glass-subtle"
            data-testid="plan-new-trip"
          >
            <Plus className="h-4 w-4 mr-2" aria-hidden="true" />
            New trip
          </Button>
          {canStartNew && <p className="mt-1.5 text-center text-xs text-muted-foreground">This one stays in your trips.</p>}
        </div>

        <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
          <DialogTrigger asChild>
            <Button variant="outline" className="w-full rounded-xl glass-subtle group">
              <FolderOpen className="h-4 w-4 mr-2" />
              Load Saved Trip
              <ChevronRight className="h-3 w-3 ml-auto opacity-40 group-hover:translate-x-0.5 transition-transform" />
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md glass rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-primary" />
                Load Saved Trip
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {tripsLoading ? (
                <SectionLoader label="Loading your trips…" className="py-8" />
              ) : trips.length === 0 ? (
                <div className="text-center py-8">
                  <FolderOpen className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">No saved trips yet</p>
                </div>
              ) : (
                trips.map((trip) => (
                  <div
                    key={trip.id}
                    className="group cursor-pointer rounded-xl border border-border/40 bg-card/50 hover:border-primary/20 hover:bg-primary/[0.02] transition-all duration-300 p-4"
                    onClick={() => onLoadTrip(trip)}
                  >
                    <div className="flex justify-between items-start">
                      <div className="space-y-1">
                        <h4 className="font-medium text-sm group-hover:text-primary transition-colors">
                          {trip.title}
                        </h4>
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          {trip.start_location} <ChevronRight className="h-3 w-3" /> {trip.end_location}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(trip.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge
                        variant={trip.status === 'completed' ? 'default' : 'secondary'}
                        className="text-xs"
                      >
                        {trip.status}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>

        {currentTripId && (
          <div className="text-xs text-center text-muted-foreground font-mono">
            {currentTripId.slice(0, 8)}…
          </div>
        )}
      </div>
    </div>
  );
}
