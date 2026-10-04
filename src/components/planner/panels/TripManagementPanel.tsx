import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { FolderOpen, Plus, Loader2 } from "lucide-react";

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
  onStartNew: () => void;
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
  onLoadTrip,
}: TripManagementPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center">
            <FolderOpen className="h-5 w-5 mr-2" />
            Trip Management
          </div>
          {hasUnsavedChanges && currentTripId && (
            <Badge variant="secondary" className="text-xs">
              Unsaved
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {user && (
          <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
            <Label htmlFor="auto-save" className="text-sm cursor-pointer">
              Auto-save
            </Label>
            <Switch
              id="auto-save"
              checked={autoSaveEnabled}
              onCheckedChange={setAutoSaveEnabled}
            />
          </div>
        )}
        <Button
          onClick={onStartNew}
          variant="outline"
          className="w-full"
        >
          <Plus className="h-4 w-4 mr-2" />
          New Trip
        </Button>

        <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
          <DialogTrigger asChild>
            <Button variant="outline" className="w-full">
              <FolderOpen className="h-4 w-4 mr-2" />
              Load Saved Trip
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Load Saved Trip</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {tripsLoading ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : trips.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">
                  No saved trips found
                </p>
              ) : (
                trips.map((trip) => (
                  <Card key={trip.id} className="cursor-pointer hover:border-primary/20 transition-colors">
                    <CardContent className="p-4" onClick={() => onLoadTrip(trip)}>
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-medium">{trip.title}</h4>
                          <p className="text-sm text-muted-foreground">
                            {trip.start_location} → {trip.end_location}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(trip.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge variant={trip.status === 'completed' ? 'default' : 'secondary'}>
                          {trip.status}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>

        {currentTripId && (
          <div className="text-xs text-center text-muted-foreground">
            Current trip ID: {currentTripId.slice(0, 8)}...
          </div>
        )}
      </CardContent>
    </Card>
  );
}
