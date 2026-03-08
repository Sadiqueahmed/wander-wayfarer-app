import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { ShieldAlert, Plus, CheckCircle2, Clock, AlertTriangle, Trash2, CalendarDays } from "lucide-react";
import { PERMIT_DATA } from "@/components/northeast/PermitGate";
import ILPDraftGenerator from "./ILPDraftGenerator";

type PermitStatusValue = "not_applied" | "applied" | "received" | "expired";

interface PermitRecord {
  id: string;
  state: string;
  status: PermitStatusValue;
  applied_date: string | null;
  received_date: string | null;
  expiry_date: string | null;
  trip_date: string | null;
  notes: string | null;
}

const STATUS_CONFIG: Record<PermitStatusValue, { label: string; color: string; icon: any }> = {
  not_applied: { label: "Not Applied", color: "bg-muted text-muted-foreground", icon: Clock },
  applied: { label: "Applied", color: "bg-travel-warning/15 text-travel-warning border-travel-warning/30", icon: Clock },
  received: { label: "Received", color: "bg-accent/15 text-accent border-accent/30", icon: CheckCircle2 },
  expired: { label: "Expired", color: "bg-destructive/15 text-destructive border-destructive/30", icon: AlertTriangle },
};

const PERMIT_STATES = Object.keys(PERMIT_DATA);

interface PermitStatusTrackerProps {
  userId: string;
}

const PermitStatusTracker = ({ userId }: PermitStatusTrackerProps) => {
  const [permits, setPermits] = useState<PermitRecord[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newState, setNewState] = useState(PERMIT_STATES[0]);
  const [tripDate, setTripDate] = useState("");
  const [profileName, setProfileName] = useState("");
  const [vaultDocs, setVaultDocs] = useState<string[]>([]);
  const [aadhaarFilePath, setAadhaarFilePath] = useState<string | null>(null);
  const [panFilePath, setPanFilePath] = useState<string | null>(null);

  useEffect(() => {
    fetchPermits();
    fetchProfileAndDocs();
  }, [userId]);

  const fetchProfileAndDocs = async () => {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", userId)
      .maybeSingle();
    if (profile?.full_name) setProfileName(profile.full_name);

    const { data: docs } = await supabase
      .from("permit_documents" as any)
      .select("document_type, file_path")
      .eq("user_id", userId);
    if (docs) {
      setVaultDocs((docs as any[]).map((d: any) => d.document_type));
      const aadhaarDoc = (docs as any[]).find((d: any) => d.document_type === "aadhaar");
      setAadhaarFilePath(aadhaarDoc?.file_path || null);
      const panDoc = (docs as any[]).find((d: any) => d.document_type === "pan");
      setPanFilePath(panDoc?.file_path || null);
    }
  };

  // Check for upcoming trips & expiry reminders
  useEffect(() => {
    permits.forEach((p) => {
      if (p.status === "received" && p.expiry_date) {
        const daysUntilExpiry = Math.ceil(
          (new Date(p.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        );
        if (daysUntilExpiry <= 3 && daysUntilExpiry > 0) {
          toast.warning(`Your ${p.state} ILP expires in ${daysUntilExpiry} day(s)!`, {
            description: "Consider renewing before your trip.",
            duration: 8000,
          });
        } else if (daysUntilExpiry <= 0) {
          toast.error(`Your ${p.state} ILP has expired.`, {
            description: "Please re-apply if you still need it.",
            duration: 8000,
          });
        }
      }
      if (p.status === "not_applied" && p.trip_date) {
        const daysUntilTrip = Math.ceil(
          (new Date(p.trip_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        );
        if (daysUntilTrip <= 7 && daysUntilTrip > 0) {
          toast.warning(`Trip to ${p.state} in ${daysUntilTrip} day(s) — ILP not yet applied!`, {
            description: "Apply now to avoid delays.",
            duration: 8000,
          });
        }
      }
    });
  }, [permits]);

  const fetchPermits = async () => {
    const { data } = await supabase
      .from("permit_status" as any)
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (data) setPermits(data as any);
  };

  const addPermit = async () => {
    const existing = permits.find((p) => p.state === newState);
    if (existing) {
      toast.error(`You already have a tracker for ${newState}.`);
      return;
    }

    await supabase.from("permit_status" as any).insert({
      user_id: userId,
      state: newState,
      status: "not_applied",
      trip_date: tripDate || null,
    } as any);

    toast.success(`${newState} ILP tracker added.`);
    setShowAdd(false);
    setTripDate("");
    await fetchPermits();
  };

  const updateStatus = async (permit: PermitRecord, newStatus: PermitStatusValue) => {
    const updates: any = { status: newStatus, updated_at: new Date().toISOString() };

    if (newStatus === "applied") updates.applied_date = new Date().toISOString().split("T")[0];
    if (newStatus === "received") {
      updates.received_date = new Date().toISOString().split("T")[0];
      // Auto-set expiry based on permit data
      const info = PERMIT_DATA[permit.state];
      if (info) {
        const days = info.validFor.includes("30") ? 30 : 15;
        const expiry = new Date();
        expiry.setDate(expiry.getDate() + days);
        updates.expiry_date = expiry.toISOString().split("T")[0];
      }
    }

    await supabase.from("permit_status" as any).update(updates).eq("id", permit.id);
    toast.success(`Status updated to "${STATUS_CONFIG[newStatus].label}".`);
    await fetchPermits();
  };

  const deletePermit = async (id: string) => {
    await supabase.from("permit_status" as any).delete().eq("id", id);
    toast.success("Tracker removed.");
    await fetchPermits();
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-permit-alert" />
              Permit Status Tracker
            </CardTitle>
            <CardDescription>
              Track your ILP applications for Northeast India states.
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {permits.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            <ShieldAlert className="h-10 w-10 mx-auto mb-2 opacity-40" />
            No permits being tracked. Add one to get started.
          </div>
        ) : (
          permits.map((permit) => {
            const config = STATUS_CONFIG[permit.status];
            const Icon = config.icon;
            const nextStatuses = getNextStatuses(permit.status);

            return (
              <div key={permit.id} className="rounded-lg border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-semibold text-sm">{permit.state} ILP</h4>
                    {permit.trip_date && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <CalendarDays className="h-3 w-3" />
                        Trip: {new Date(permit.trip_date).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={`${config.color} border gap-1`}>
                      <Icon className="h-3 w-3" />
                      {config.label}
                    </Badge>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => deletePermit(permit.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Timeline info */}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {permit.applied_date && <span>Applied: {new Date(permit.applied_date).toLocaleDateString()}</span>}
                  {permit.received_date && <span>Received: {new Date(permit.received_date).toLocaleDateString()}</span>}
                  {permit.expiry_date && (
                    <span className={new Date(permit.expiry_date) < new Date() ? "text-destructive font-medium" : ""}>
                      Expires: {new Date(permit.expiry_date).toLocaleDateString()}
                    </span>
                  )}
                </div>

                {/* Status transition buttons + Draft ILP */}
                <div className="flex flex-wrap gap-2">
                  {nextStatuses.map((ns) => {
                    const nsConfig = STATUS_CONFIG[ns];
                    return (
                      <Button
                        key={ns}
                        size="sm"
                        variant="outline"
                        className="text-xs gap-1"
                        onClick={() => updateStatus(permit, ns)}
                      >
                        <nsConfig.icon className="h-3 w-3" />
                        Mark as {nsConfig.label}
                      </Button>
                    );
                  })}
                  {(permit.status === "not_applied" || permit.status === "applied") && (
                    <ILPDraftGenerator
                      state={permit.state}
                      profileName={profileName}
                      hasAadhaar={vaultDocs.includes("aadhaar")}
                      hasPhoto={vaultDocs.includes("passport_photo")}
                      hasPAN={vaultDocs.includes("pan")}
                      tripDate={permit.trip_date}
                      aadhaarFilePath={aadhaarFilePath}
                      panFilePath={panFilePath}
                    />
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Add Dialog */}
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Track a New Permit</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>State</Label>
                <select
                  value={newState}
                  onChange={(e) => setNewState(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {PERMIT_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Trip Date (optional)</Label>
                <Input type="date" value={tripDate} onChange={(e) => setTripDate(e.target.value)} />
                <p className="text-xs text-muted-foreground">
                  We'll remind you if the trip is approaching and ILP isn't ready.
                </p>
              </div>
              <Button className="w-full" onClick={addPermit}>
                <Plus className="h-4 w-4 mr-2" />
                Add Tracker
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

function getNextStatuses(current: PermitStatusValue): PermitStatusValue[] {
  switch (current) {
    case "not_applied": return ["applied"];
    case "applied": return ["received"];
    case "received": return ["expired"];
    case "expired": return ["not_applied"];
    default: return [];
  }
}

export default PermitStatusTracker;
