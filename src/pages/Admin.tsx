/**
 * /admin — review community submissions.
 *  - Stays: approve / reject / unpublish (only verified stays are public), and
 *    Edit opens the listing editor (/host/listings/:id) in admin mode.
 *  - Hosts (P5.4): claims on listings, and new contact numbers on live listings.
 *  - Verified host (P5.5): approve with the checks done, reject with a reason, or revoke.
 *  - Pins (pit_stops): mark verified, or delete spam / wrong pins.
 *  - Road reports: hide / show, or delete.
 *  - Reports (P6.5): what people reported; remove, dismiss or suspend.
 *  - Feedback (M1 beta): what riders sent from /feedback; mark handled.
 *  - Cafe reports (R1.45, under Places): "closed for good" answers and change notes.
 * Access is enforced in the database (RLS + has_role 'admin'); this page is
 * only reachable through <AdminRoute>.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { SectionLoader } from "@/components/ui/spinner";
import {
  BadgeCheck,
  Check,
  Eye,
  EyeOff,
  Home,
  MapPin,
  Pencil,
  Phone,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Construction,
  Flag,
  MessageSquareText,
  Gauge,
  Mountain,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { stayKeys } from "@/hooks/useStays";
import { CLAIM_RELATIONS, HOST_CHECKS, HOST_CHECK_ORDER, verifiedHostLine, type ClaimRelation, type HostCheck } from "@/lib/listings/host";
import { LISTING_TYPES, NETWORK_LABELS, STAY_TYPES, type ListingType, type NetworkReliability, type StayType } from "@/types/stay";
import { CONFIRMATIONS_TO_VERIFY, parsePoint, placePath, placeTypeLabel } from "@/lib/places";
import { HELP_CONFIRMATIONS_TO_VERIFY, helpKind, servesLabel, telHref } from "@/lib/helpPoints";
import { cn } from "@/lib/utils";
import { kindLabel } from "@/lib/feedback";
import UsageSection from "@/components/admin/UsageSection";
import CafeReports from "@/components/admin/CafeReports";
import ModerationQueue, { useOpenReportCount } from "@/components/admin/ModerationQueue";

type StayRow = Tables<"stays">;
type PinRow = Tables<"pit_stops">;
type ReportRow = Tables<"road_reports">;
type StayStatus = "pending" | "verified" | "rejected";
type Section = "flags" | "feedback" | "stays" | "places" | "help" | "pins" | "reports" | "usage";
type FeedbackRow = Tables<"feedback">;
type PlaceRow = Tables<"destinations">;
type HelpRow = Tables<"help_points">;
type HelpPhoneRow = Tables<"help_point_phones">;

const INK = "hsl(var(--foreground))";
const MUTED = "hsl(var(--muted-foreground))";

const ago = (iso: string) => formatDistanceToNow(new Date(iso), { addSuffix: true });
const mapLink = (lat: number, lng: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`;

/* ─── data ─── */

const adminKeys = {
  stays: (s: StayStatus) => ["admin", "stays", s] as const,
  pendingCount: ["admin", "stays", "pending-count"] as const,
  claims: ["admin", "host", "claims"] as const,
  contactChanges: ["admin", "host", "contact-changes"] as const,
  verification: ["admin", "host", "verification"] as const,
  pins: ["admin", "pins"] as const,
  places: ["admin", "places"] as const,
  unverifiedPlaces: ["admin", "places", "unverified-count"] as const,
  reports: ["admin", "reports"] as const,
  help: ["admin", "help-points"] as const,
  pendingHelpPhones: ["admin", "help-points", "pending-phones"] as const,
  feedback: ["admin", "feedback"] as const,
};

function useFeedback() {
  return useQuery({
    queryKey: adminKeys.feedback,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feedback")
        .select("*")
        .order("status", { ascending: false }) // "open" before "handled"
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data as FeedbackRow[];
    },
  });
}

function useAdminStays(status: StayStatus) {
  return useQuery({
    queryKey: adminKeys.stays(status),
    queryFn: async () => {
      const { data, error } = await supabase.from("stays").select("*").eq("status", status).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

function usePendingCount() {
  return useQuery({
    queryKey: adminKeys.pendingCount,
    queryFn: async () => {
      const { count, error } = await supabase.from("stays").select("id", { count: "exact", head: true }).eq("status", "pending");
      if (error) throw error;
      return count ?? 0;
    },
  });
}

type ClaimRow = Tables<"listing_claims"> & {
  stays: Pick<StayRow, "id" | "name" | "village" | "state" | "host_name" | "host_phone" | "host_whatsapp" | "owner_id"> | null;
};

function useHostClaims() {
  return useQuery({
    queryKey: adminKeys.claims,
    queryFn: async (): Promise<ClaimRow[]> => {
      const { data, error } = await supabase
        .from("listing_claims")
        .select("*, stays(id, name, village, state, host_name, host_phone, host_whatsapp, owner_id)")
        .eq("status", "pending")
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as ClaimRow[];
    },
  });
}

type VerificationRow = Tables<"host_verification_requests"> & {
  stays: Pick<StayRow, "id" | "name" | "village" | "state" | "host_name" | "host_phone" | "host_whatsapp" | "owner_id"> | null;
};

/** Hosts asking for the Verified host badge. */
function useVerificationRequests() {
  return useQuery({
    queryKey: adminKeys.verification,
    queryFn: async (): Promise<VerificationRow[]> => {
      const { data, error } = await supabase
        .from("host_verification_requests")
        .select("*, stays(id, name, village, state, host_name, host_phone, host_whatsapp, owner_id)")
        .eq("status", "pending")
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as VerificationRow[];
    },
  });
}

/** Live listings whose host asked to change a contact number. */
function useContactChanges() {
  return useQuery({
    queryKey: adminKeys.contactChanges,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stays")
        .select("*")
        .or("pending_host_phone.not.is.null,pending_host_whatsapp.not.is.null")
        .order("updated_at");
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Places riders added (P3.3), unverified first. Team-added places aren't moderated here. */
function useCommunityPlaces() {
  return useQuery({
    queryKey: adminKeys.places,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("destinations")
        .select("*")
        .not("added_by", "is", null)
        .order("verification", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
}

function useUnverifiedPlaceCount() {
  return useQuery({
    queryKey: adminKeys.unverifiedPlaces,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("destinations")
        .select("id", { count: "exact", head: true })
        .eq("verification", "community");
      if (error) throw error;
      return count ?? 0;
    },
  });
}

/** Help points (P7.3), unverified first, with every phone number (admins can read them all). */
function useAdminHelpPoints() {
  return useQuery({
    queryKey: adminKeys.help,
    queryFn: async (): Promise<{ points: HelpRow[]; phones: Record<string, HelpPhoneRow> }> => {
      const [points, phones] = await Promise.all([
        supabase.from("help_points").select("*").order("verification", { ascending: true }).order("created_at", { ascending: false }).limit(300),
        supabase.from("help_point_phones").select("*"),
      ]);
      if (points.error) throw points.error;
      if (phones.error) throw phones.error;
      return { points: points.data ?? [], phones: Object.fromEntries((phones.data ?? []).map((r) => [r.help_point_id, r])) };
    },
  });
}

function usePendingHelpPhoneCount() {
  return useQuery({
    queryKey: adminKeys.pendingHelpPhones,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("help_point_phones")
        .select("help_point_id", { count: "exact", head: true })
        .eq("status", "pending");
      if (error) throw error;
      return count ?? 0;
    },
  });
}

function usePins() {
  return useQuery({
    queryKey: adminKeys.pins,
    queryFn: async () => {
      const { data, error } = await supabase.from("pit_stops").select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });
}

function useReports() {
  return useQuery({
    queryKey: adminKeys.reports,
    queryFn: async () => {
      const { data, error } = await supabase.from("road_reports").select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });
}

/** Runs an update/delete and refreshes the admin lists plus the public caches they feed. */
function useModerate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (fn: () => PromiseLike<{ error: { message: string } | null; count?: number | null }>) => {
      const { error, count } = await fn();
      if (error) throw new Error(error.message);
      // RLS silently matches 0 rows when the caller isn't allowed.
      if (count === 0) throw new Error("Nothing changed. Your account may not have admin rights in the database yet.");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      qc.invalidateQueries({ queryKey: stayKeys.all });
      qc.invalidateQueries({ queryKey: ["pit-stops"] });
      qc.invalidateQueries({ queryKey: ["road-reports"] });
      qc.invalidateQueries({ queryKey: ["help-points"] });
      qc.invalidateQueries({ queryKey: ["explore", "places"] });
      qc.invalidateQueries({ queryKey: ["place"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Action failed"),
  });
}

/* ─── small pieces ─── */

function Card({ children, dim }: { children: React.ReactNode; dim?: boolean }) {
  return (
    <article
      className={cn("rounded-2xl bg-card p-4 sm:p-5 space-y-3", dim && "opacity-60")}
      style={{ border: "1px solid hsl(var(--foreground) / 0.08)" }}
    >
      {children}
    </article>
  );
}

function Meta({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" style={{ color: MUTED }}>
      {children}
    </p>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl py-12 text-center text-sm" style={{ color: MUTED, border: "1px dashed hsl(var(--foreground) / 0.15)" }}>
      {children}
    </p>
  );
}

function Loading() {
  return (
    <SectionLoader className="py-12" />
  );
}

function LoadError({ error }: { error: unknown }) {
  return <Empty>Couldn't load: {error instanceof Error ? error.message : "unknown error"}</Empty>;
}

function ConfirmDelete({ what, onConfirm, disabled }: { what: string; onConfirm: () => void; disabled?: boolean }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={disabled}>
          <Trash2 className="h-4 w-4" /> Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {what}?</AlertDialogTitle>
          <AlertDialogDescription>This removes it for everyone and can't be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* ─── sections ─── */

function HostRequests() {
  const { data: claims = [] } = useHostClaims();
  const { data: changes = [] } = useContactChanges();
  const { data: verification = [] } = useVerificationRequests();
  const moderate = useModerate();
  if (!claims.length && !changes.length && !verification.length) return null;

  const review = (c: ClaimRow, approve: boolean) =>
    moderate.mutate(() => supabase.rpc("review_listing_claim", { p_claim: c.id, p_approve: approve }), {
      onSuccess: () => toast.success(approve ? `${c.stays?.name ?? "Listing"} now has a host` : "Claim rejected"),
    });
  const decideNumber = (s: StayRow, approve: boolean) =>
    moderate.mutate(
      () =>
        supabase
          .from("stays")
          .update(
            {
              ...(approve && s.pending_host_phone != null ? { host_phone: s.pending_host_phone || null } : {}),
              ...(approve && s.pending_host_whatsapp != null ? { host_whatsapp: s.pending_host_whatsapp || null } : {}),
              pending_host_phone: null,
              pending_host_whatsapp: null,
            },
            { count: "exact" },
          )
          .eq("id", s.id),
      { onSuccess: () => toast.success(approve ? "New number is live" : "Number change rejected") },
    );

  return (
    <section className="space-y-3" aria-label="Host requests">
      <h2 className="text-lg font-semibold" style={{ color: INK }}>
        Host requests
      </h2>
      {claims.map((c) => (
        <Card key={c.id}>
          <div>
            <h3 className="text-base font-semibold" style={{ color: INK }}>
              Claim: {c.stays?.name ?? "deleted listing"}
            </h3>
            <Meta>
              <span>{c.stays ? `${c.stays.village}, ${c.stays.state}` : ""}</span>·<span>{CLAIM_RELATIONS[c.relation as ClaimRelation] ?? c.relation}</span>·
              <span>sent {ago(c.created_at)}</span>
            </Meta>
          </div>
          <Meta>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Phone className="h-3 w-3" /> Claimant: {c.phone}
            </span>
            {c.stays && (
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                Listing's number: {[c.stays.host_phone, c.stays.host_whatsapp].filter(Boolean).join(" · ") || "none"}
                {c.stays.host_name ? ` (${c.stays.host_name})` : ""}
              </span>
            )}
          </Meta>
          {c.note && <p className="text-sm" style={{ color: "hsl(var(--foreground) / 0.8)" }}>“{c.note}”</p>}
          <p className="text-xs" style={{ color: MUTED }}>
            Call the listing's number (not the claimant's) and ask whether this person runs the place.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={moderate.isPending || !c.stays || !!c.stays.owner_id} onClick={() => review(c, true)}>
              <Check className="h-4 w-4" /> Approve claim
            </Button>
            <Button size="sm" variant="outline" disabled={moderate.isPending} onClick={() => review(c, false)}>
              <X className="h-4 w-4" /> Reject
            </Button>
          </div>
        </Card>
      ))}
      {changes.map((s) => (
        <Card key={s.id}>
          <div>
            <h3 className="text-base font-semibold" style={{ color: INK }}>
              New number: {s.name}
            </h3>
            <Meta>
              <span>
                {s.village}, {s.state}
              </span>
              ·<span>asked {ago(s.updated_at)}</span>
            </Meta>
          </div>
          <Meta>
            {s.pending_host_phone != null && (
              <span className="font-mono tabular-nums">
                Phone: {s.host_phone ?? "none"} → {s.pending_host_phone || "remove"}
              </span>
            )}
            {s.pending_host_whatsapp != null && (
              <span className="font-mono tabular-nums">
                WhatsApp: {s.host_whatsapp ?? "none"} → {s.pending_host_whatsapp || "remove"}
              </span>
            )}
          </Meta>
          <p className="text-xs" style={{ color: MUTED }}>
            Call the new number and check it's the same host before approving.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={moderate.isPending} onClick={() => decideNumber(s, true)}>
              <Check className="h-4 w-4" /> Approve number
            </Button>
            <Button size="sm" variant="outline" disabled={moderate.isPending} onClick={() => decideNumber(s, false)}>
              <X className="h-4 w-4" /> Reject
            </Button>
          </div>
        </Card>
      ))}
      {verification.map((r) => (
        <VerificationCard key={r.id} r={r} />
      ))}
    </section>
  );
}

function VerificationCard({ r }: { r: VerificationRow }) {
  const moderate = useModerate();
  const [checks, setChecks] = useState<HostCheck[]>(["id"]);
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const stillOwner = !!r.stays && r.stays.owner_id === r.user_id;
  const toggle = (c: HostCheck, on: boolean) => setChecks((list) => (on ? [...list, c] : list.filter((x) => x !== c)));
  const decide = (approve: boolean) =>
    moderate.mutate(
      () =>
        supabase.rpc("review_host_verification", {
          p_request: r.id,
          p_approve: approve,
          p_checks: approve ? checks : [],
          p_reason: approve ? undefined : reason.trim(),
        }),
      { onSuccess: () => toast.success(approve ? `${r.stays?.name ?? "Listing"} has the Verified host badge` : "Request rejected") },
    );

  return (
    <Card>
      <div>
        <h3 className="text-base font-semibold" style={{ color: INK }}>
          Verified host: {r.stays?.name ?? "deleted listing"}
        </h3>
        <Meta>
          <span>{r.stays ? `${r.stays.village}, ${r.stays.state}` : ""}</span>·<span>asked {ago(r.created_at)}</span>
          {!stillOwner && (
            <>
              ·<span style={{ color: "hsl(var(--destructive))" }}>no longer the host of this listing</span>
            </>
          )}
        </Meta>
      </div>
      {r.stays && (
        <Meta>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <Phone className="h-3 w-3" /> {[r.stays.host_phone, r.stays.host_whatsapp].filter(Boolean).join(" · ") || "no number"}
            {r.stays.host_name ? ` (${r.stays.host_name})` : ""}
          </span>
        </Meta>
      )}
      {r.note && <p className="text-sm" style={{ color: "hsl(var(--foreground) / 0.8)" }}>“{r.note}”</p>}
      <p className="text-xs" style={{ color: MUTED }}>
        Video call the listing's number. Check the photo ID matches the person and the host name. Don't screenshot or keep any document.
      </p>
      <fieldset className="space-y-2">
        <legend className="text-xs font-medium" style={{ color: INK }}>
          What you checked
        </legend>
        {HOST_CHECK_ORDER.map((c) => (
          <label key={c} className="flex items-center gap-2 text-sm" style={{ color: INK }}>
            <Checkbox checked={checks.includes(c)} onCheckedChange={(v) => toggle(c, v === true)} />
            {HOST_CHECKS[c]}
            {c === "id" && <span className="text-xs" style={{ color: MUTED }}>(required)</span>}
          </label>
        ))}
      </fieldset>
      {rejecting && (
        <div className="space-y-1">
          <label htmlFor={`reason-${r.id}`} className="text-xs font-medium" style={{ color: INK }}>
            Why not? The host sees this.
          </label>
          <Input
            id={`reason-${r.id}`}
            value={reason}
            maxLength={300}
            placeholder="e.g. The name on the ID didn't match the host name."
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {!rejecting && (
          <Button size="sm" disabled={moderate.isPending || !stillOwner || !checks.includes("id")} onClick={() => decide(true)}>
            <ShieldCheck className="h-4 w-4" /> Approve badge
          </Button>
        )}
        {rejecting ? (
          <>
            <Button size="sm" variant="outline" disabled={moderate.isPending || !reason.trim()} onClick={() => decide(false)}>
              <X className="h-4 w-4" /> Send rejection
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </>
        ) : (
          <Button size="sm" variant="outline" disabled={moderate.isPending} onClick={() => setRejecting(true)}>
            <X className="h-4 w-4" /> Reject
          </Button>
        )}
      </div>
    </Card>
  );
}

/** Take the Verified host badge away, with a reason the host sees. */
function RevokeHostBadge({ stay, disabled }: { stay: StayRow; disabled?: boolean }) {
  const moderate = useModerate();
  const [reason, setReason] = useState("");
  return (
    <AlertDialog onOpenChange={(open) => !open && setReason("")}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" disabled={disabled}>
          <ShieldOff className="h-4 w-4" /> Remove host badge
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove the Verified host badge from {stay.name}?</AlertDialogTitle>
          <AlertDialogDescription>The listing stays live. The host is told why and can ask again.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1">
          <label htmlFor={`revoke-${stay.id}`} className="text-sm font-medium">
            Reason
          </label>
          <Input
            id={`revoke-${stay.id}`}
            value={reason}
            maxLength={300}
            placeholder="e.g. Several travellers reported the host never replies."
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={!reason.trim()}
            onClick={() =>
              moderate.mutate(() => supabase.rpc("revoke_host_verification", { p_listing: stay.id, p_reason: reason.trim() }), {
                onSuccess: () => toast.success("Badge removed"),
              })
            }
          >
            Remove badge
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function StaysSection() {
  const [status, setStatus] = useState<StayStatus>("pending");
  const { data, isLoading, error } = useAdminStays(status);
  const moderate = useModerate();

  const setStayStatus = (s: StayRow, next: StayStatus, msg: string) =>
    moderate.mutate(
      () => supabase.from("stays").update({ status: next }, { count: "exact" }).eq("id", s.id),
      { onSuccess: () => toast.success(msg) },
    );

  return (
    <div className="space-y-4">
      <HostRequests />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Stay status">
        {(["pending", "verified", "rejected"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            aria-pressed={status === s}
            className="h-9 rounded-full px-4 text-sm font-medium capitalize transition-colors"
            style={{
              background: status === s ? INK : "hsl(var(--card))",
              color: status === s ? "hsl(var(--paper))" : MUTED,
              border: "1px solid hsl(var(--foreground) / 0.1)",
            }}
          >
            {s === "verified" ? "Live" : s}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Loading />
      ) : error ? (
        <LoadError error={error} />
      ) : !data?.length ? (
        <Empty>{status === "pending" ? "No stays waiting for review." : `No ${status === "verified" ? "live" : status} stays.`}</Empty>
      ) : (
        data.map((s) => (
          <Card key={s.id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-semibold" style={{ color: INK }}>
                  {s.name}
                </h3>
                <Meta>
                  <span>
                    {s.stay_type ? (STAY_TYPES[s.stay_type as StayType] ?? s.stay_type) : (LISTING_TYPES[s.listing_type as ListingType] ?? s.listing_type)}
                  </span>
                  ·
                  <span>
                    {s.village}, {s.state}
                  </span>
                  ·<span>submitted {ago(s.created_at)}</span>
                  {s.owner_id && status === "pending" && (
                    <>
                      ·<span style={{ color: "hsl(var(--primary))" }}>added by its host: call to confirm</span>
                    </>
                  )}
                  {s.host_verified_at && (
                    <>
                      ·
                      <span className="inline-flex items-center gap-1" style={{ color: "hsl(var(--forest))" }}>
                        <BadgeCheck className="h-3 w-3" /> {verifiedHostLine(s)}
                      </span>
                    </>
                  )}
                </Meta>
              </div>
              {s.price_min != null && (
                <p className="font-mono tabular-nums text-sm" style={{ color: INK }}>
                  ₹{s.price_min.toLocaleString("en-IN")}
                  {s.price_max != null && s.price_max !== s.price_min && `–₹${s.price_max.toLocaleString("en-IN")}`}
                  <span className="font-sans text-xs" style={{ color: MUTED }}>
                    {" "}
                    / night
                  </span>
                </p>
              )}
            </div>

            {s.description && <p className="text-sm leading-relaxed" style={{ color: "hsl(var(--foreground) / 0.8)" }}>{s.description}</p>}

            <Meta>
              {s.host_name && <span>Host: {s.host_name}{s.host_community ? ` (${s.host_community})` : ""}</span>}
              {(s.host_phone || s.host_whatsapp) && (
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Phone className="h-3 w-3" /> {[s.host_phone, s.host_whatsapp && s.host_whatsapp !== s.host_phone ? `WhatsApp ${s.host_whatsapp}` : null].filter(Boolean).join(" · ")}
                </span>
              )}
              {s.latitude != null && s.longitude != null ? (
                <a href={mapLink(s.latitude, s.longitude)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                  <MapPin className="h-3 w-3" /> Check location
                </a>
              ) : (
                <span className="inline-flex items-center gap-1" style={{ color: "hsl(var(--primary))" }}>
                  <MapPin className="h-3 w-3" /> No location (won't show on the map or routes)
                </span>
              )}
            </Meta>

            <Meta>
              {s.has_bike_parking && <span>Bike parking</span>}
              {s.has_hot_water && <span>Hot water</span>}
              {s.has_fireplace && <span>Fireplace</span>}
              <span>{NETWORK_LABELS[s.network_reliability as NetworkReliability] ?? s.network_reliability}</span>
            </Meta>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button asChild size="sm" variant="outline">
                <Link to={`/host/listings/${s.id}`}>
                  <Pencil className="h-4 w-4" /> Edit
                </Link>
              </Button>
              {status !== "verified" && (
                <Button size="sm" disabled={moderate.isPending} onClick={() => setStayStatus(s, "verified", `${s.name} is now live`)}>
                  <Check className="h-4 w-4" /> Approve
                </Button>
              )}
              {status === "pending" && (
                <Button size="sm" variant="outline" disabled={moderate.isPending} onClick={() => setStayStatus(s, "rejected", `${s.name} rejected`)}>
                  <X className="h-4 w-4" /> Reject
                </Button>
              )}
              {status === "verified" && s.host_verified_at && <RevokeHostBadge stay={s} disabled={moderate.isPending} />}
              {status === "verified" && (
                <Button size="sm" variant="outline" disabled={moderate.isPending} onClick={() => setStayStatus(s, "pending", `${s.name} unpublished and back in review`)}>
                  <RotateCcw className="h-4 w-4" /> Unpublish
                </Button>
              )}
              <ConfirmDelete
                what={`"${s.name}"`}
                disabled={moderate.isPending}
                onConfirm={() =>
                  moderate.mutate(() => supabase.from("stays").delete({ count: "exact" }).eq("id", s.id), {
                    onSuccess: () => toast.success("Stay deleted"),
                  })
                }
              />
            </div>
          </Card>
        ))
      )}
    </div>
  );
}

function PlacesSection() {
  const { data, isLoading, error } = useCommunityPlaces();
  const moderate = useModerate();
  const contributorIds = [...new Set((data ?? []).map((p) => p.added_by!))].sort();
  const { data: names = {} } = useQuery({
    queryKey: ["admin", "places", "contributors", contributorIds],
    enabled: contributorIds.length > 0,
    queryFn: async (): Promise<Record<string, string | null>> => {
      const { data: rows, error: err } = await supabase.from("profiles").select("user_id, full_name").in("user_id", contributorIds);
      if (err) throw err;
      return Object.fromEntries((rows ?? []).map((r) => [r.user_id, r.full_name]));
    },
  });

  if (isLoading) return <Loading />;
  if (error) return <LoadError error={error} />;
  if (!data?.length) return <Empty>No rider-added places yet.</Empty>;

  return (
    <div className="space-y-4">
      {data.map((p: PlaceRow) => {
        const unverified = p.verification === "community";
        const pt = parsePoint(p.coordinates);
        return (
          <Card key={p.id}>
            <div className="min-w-0">
              <h3 className="flex items-center gap-1.5 text-base font-semibold" style={{ color: INK }}>
                <Link to={placePath(p)} className="hover:underline">
                  {p.name}
                </Link>
                {!unverified && <BadgeCheck className="h-4 w-4 text-safe" aria-label="Verified" />}
              </h3>
              <Meta>
                <span>{placeTypeLabel(p.category)}</span>·<span>{p.location}</span>
                ·<span>added {ago(p.created_at)}{names[p.added_by!] ? ` by ${names[p.added_by!]}` : ""}</span>
                ·
                <span className="font-mono tabular-nums">
                  {unverified ? `${p.confirmations}/${CONFIRMATIONS_TO_VERIFY} confirmations` : "verified"}
                </span>
              </Meta>
            </div>
            {p.description && <p className="text-sm leading-relaxed" style={{ color: "hsl(var(--foreground) / 0.8)" }}>{p.description}</p>}
            <Meta>
              {pt && (
                <a href={mapLink(pt[1], pt[0])} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                  <MapPin className="h-3 w-3" /> Check location
                </a>
              )}
              {p.best_time && <span>Best: {p.best_time}</span>}
              {p.biker_friendly && <span>Rider-friendly</span>}
            </Meta>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                size="sm"
                variant={unverified ? "default" : "outline"}
                disabled={moderate.isPending}
                onClick={() =>
                  moderate.mutate(
                    () =>
                      supabase
                        .from("destinations")
                        .update({ verification: unverified ? "verified" : "community" }, { count: "exact" })
                        .eq("id", p.id),
                    { onSuccess: () => toast.success(unverified ? "Marked verified" : "Back to unverified") },
                  )
                }
              >
                <BadgeCheck className="h-4 w-4" /> {unverified ? "Mark verified" : "Unverify"}
              </Button>
              <ConfirmDelete
                what={`"${p.name}"`}
                disabled={moderate.isPending}
                onConfirm={() =>
                  moderate.mutate(() => supabase.from("destinations").delete({ count: "exact" }).eq("id", p.id), {
                    onSuccess: () => toast.success("Place removed"),
                  })
                }
              />
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function HelpPointsSection() {
  const { data, isLoading, error } = useAdminHelpPoints();
  const moderate = useModerate();
  const contributorIds = [...new Set((data?.points ?? []).map((p) => p.added_by).filter((id): id is string => !!id))].sort();
  const { data: names = {} } = useQuery({
    queryKey: ["admin", "help-points", "contributors", contributorIds],
    enabled: contributorIds.length > 0,
    queryFn: async (): Promise<Record<string, string | null>> => {
      const { data: rows, error: err } = await supabase.from("profiles").select("user_id, full_name").in("user_id", contributorIds);
      if (err) throw err;
      return Object.fromEntries((rows ?? []).map((r) => [r.user_id, r.full_name]));
    },
  });

  if (isLoading) return <Loading />;
  if (error) return <LoadError error={error} />;
  if (!data?.points.length) return <Empty>No help points yet.</Empty>;

  // Points with a number waiting for review come first.
  const points = [...data.points].sort(
    (a, b) => Number(data.phones[b.id]?.status === "pending") - Number(data.phones[a.id]?.status === "pending"),
  );

  const setPhoneStatus = (id: string, status: "approved" | "rejected" | "pending", done: string) =>
    moderate.mutate(
      () => supabase.from("help_point_phones").update({ status }, { count: "exact" }).eq("help_point_id", id),
      { onSuccess: () => toast.success(done) },
    );

  return (
    <div className="space-y-4">
      {points.map((p) => {
        const unverified = p.verification === "community";
        const phone = data.phones[p.id];
        const serves = p.kind === "mechanic" ? servesLabel(p.serves) : null;
        return (
          <Card key={p.id}>
            <div className="min-w-0">
              <h3 className="flex items-center gap-1.5 text-base font-semibold" style={{ color: INK }}>
                {p.name}
                {!unverified && <BadgeCheck className="h-4 w-4 text-safe" aria-label="Verified" />}
              </h3>
              <Meta>
                <span>{helpKind(p.kind).label}</span>
                {serves && <>·<span>{serves}</span></>}
                {p.open_24h && <>·<span>24 hours</span></>}
                ·<span>{[p.area, p.state].filter(Boolean).join(", ")}</span>
                ·<span>added {ago(p.created_at)}{p.added_by && names[p.added_by] ? ` by ${names[p.added_by]}` : ""}</span>
                ·
                <span className="font-mono tabular-nums">
                  {unverified ? `${p.confirmations}/${HELP_CONFIRMATIONS_TO_VERIFY} confirmations` : "verified"}
                </span>
              </Meta>
            </div>
            {p.notes && <p className="text-sm leading-relaxed" style={{ color: "hsl(var(--foreground) / 0.8)" }}>{p.notes}</p>}
            <Meta>
              <a href={mapLink(p.lat, p.lng)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                <MapPin className="h-3 w-3" /> Check location
              </a>
            </Meta>
            {phone && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg p-2.5" style={{ background: "hsl(var(--foreground) / 0.04)" }}>
                <Phone className="h-4 w-4" style={{ color: MUTED }} aria-hidden="true" />
                <a href={telHref(phone.phone)} className="font-mono text-sm tabular-nums underline" style={{ color: INK }}>
                  {phone.phone}
                </a>
                <span className="text-xs capitalize" style={{ color: MUTED }}>
                  {phone.status === "pending" ? "waiting for review" : phone.status}
                </span>
                <span className="ml-auto flex flex-wrap gap-2">
                  {phone.status !== "approved" && (
                    <Button size="sm" disabled={moderate.isPending} onClick={() => setPhoneStatus(p.id, "approved", "Number approved")}>
                      <Check className="h-4 w-4" /> Approve number
                    </Button>
                  )}
                  {phone.status !== "rejected" && (
                    <Button size="sm" variant="outline" disabled={moderate.isPending} onClick={() => setPhoneStatus(p.id, "rejected", "Number rejected")}>
                      <X className="h-4 w-4" /> Reject
                    </Button>
                  )}
                </span>
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                size="sm"
                variant={unverified ? "default" : "outline"}
                disabled={moderate.isPending}
                onClick={() =>
                  moderate.mutate(
                    () =>
                      supabase
                        .from("help_points")
                        .update({ verification: unverified ? "verified" : "community" }, { count: "exact" })
                        .eq("id", p.id),
                    { onSuccess: () => toast.success(unverified ? "Marked verified" : "Back to unverified") },
                  )
                }
              >
                <BadgeCheck className="h-4 w-4" /> {unverified ? "Mark verified" : "Unverify"}
              </Button>
              <ConfirmDelete
                what={`"${p.name}"`}
                disabled={moderate.isPending}
                onConfirm={() =>
                  moderate.mutate(() => supabase.from("help_points").delete({ count: "exact" }).eq("id", p.id), {
                    onSuccess: () => toast.success("Help point removed"),
                  })
                }
              />
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function PinsSection() {
  const { data, isLoading, error } = usePins();
  const moderate = useModerate();

  if (isLoading) return <Loading />;
  if (error) return <LoadError error={error} />;
  if (!data?.length) return <Empty>No community pins yet.</Empty>;

  return (
    <div className="space-y-4">
      {data.map((p: PinRow) => (
        <Card key={p.id}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="flex items-center gap-1.5 text-base font-semibold" style={{ color: INK }}>
                {p.name}
                {p.is_verified && <BadgeCheck className="h-4 w-4 text-safe" aria-label="Verified" />}
              </h3>
              <Meta>
                <span className="capitalize">{p.category.replace(/[-_]/g, " ")}</span>
                {p.state && <>·<span>{p.state}</span></>}
                ·<span>added {ago(p.created_at)}</span>
                {!!p.upvotes && <>·<span className="font-mono tabular-nums">{p.upvotes} upvotes</span></>}
              </Meta>
            </div>
          </div>
          {p.description && <p className="text-sm leading-relaxed" style={{ color: "hsl(var(--foreground) / 0.8)" }}>{p.description}</p>}
          <Meta>
            <a href={mapLink(p.lat, p.lng)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
              <MapPin className="h-3 w-3" /> Check location
            </a>
            {p.route_name && <span>Route: {p.route_name}</span>}
          </Meta>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              size="sm"
              variant={p.is_verified ? "outline" : "default"}
              disabled={moderate.isPending}
              onClick={() =>
                moderate.mutate(() => supabase.from("pit_stops").update({ is_verified: !p.is_verified }, { count: "exact" }).eq("id", p.id), {
                  onSuccess: () => toast.success(p.is_verified ? "Marked unverified" : "Marked verified"),
                })
              }
            >
              <BadgeCheck className="h-4 w-4" /> {p.is_verified ? "Unverify" : "Mark verified"}
            </Button>
            <ConfirmDelete
              what={`"${p.name}"`}
              disabled={moderate.isPending}
              onConfirm={() =>
                moderate.mutate(() => supabase.from("pit_stops").delete({ count: "exact" }).eq("id", p.id), {
                  onSuccess: () => toast.success("Pin deleted"),
                })
              }
            />
          </div>
        </Card>
      ))}
    </div>
  );
}

function ReportsSection() {
  const { data, isLoading, error } = useReports();
  const moderate = useModerate();

  if (isLoading) return <Loading />;
  if (error) return <LoadError error={error} />;
  if (!data?.length) return <Empty>No road reports yet.</Empty>;

  return (
    <div className="space-y-4">
      {data.map((r: ReportRow) => (
        <Card key={r.id} dim={!r.is_active}>
          <div className="min-w-0">
            <h3 className="text-base font-semibold capitalize" style={{ color: INK }}>
              {r.report_type.replace(/[-_]/g, " ")} · {r.location}
            </h3>
            <Meta>
              <span className="capitalize">Severity: {r.severity}</span>·<span>{r.route_name}</span>·
              <span>reported {ago(r.created_at)}</span>
              {!r.is_active && <>·<span>Hidden</span></>}
            </Meta>
          </div>
          {r.description && <p className="text-sm leading-relaxed" style={{ color: "hsl(var(--foreground) / 0.8)" }}>{r.description}</p>}
          {r.lat != null && r.lng != null && (
            <Meta>
              <a href={mapLink(r.lat, r.lng)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                <MapPin className="h-3 w-3" /> Check location
              </a>
            </Meta>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              size="sm"
              variant="outline"
              disabled={moderate.isPending}
              onClick={() =>
                moderate.mutate(() => supabase.from("road_reports").update({ is_active: !r.is_active }, { count: "exact" }).eq("id", r.id), {
                  onSuccess: () => toast.success(r.is_active ? "Report hidden" : "Report visible again"),
                })
              }
            >
              {r.is_active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {r.is_active ? "Hide" : "Show"}
            </Button>
            <ConfirmDelete
              what="this report"
              disabled={moderate.isPending}
              onConfirm={() =>
                moderate.mutate(() => supabase.from("road_reports").delete({ count: "exact" }).eq("id", r.id), {
                  onSuccess: () => toast.success("Report deleted"),
                })
              }
            />
          </div>
        </Card>
      ))}
    </div>
  );
}

function FeedbackSection() {
  const { data, isLoading, error } = useFeedback();
  const moderate = useModerate();
  const senderIds = [...new Set((data ?? []).map((f) => f.user_id))];
  const { data: names = {} } = useQuery({
    queryKey: ["admin", "feedback", "senders", senderIds],
    enabled: senderIds.length > 0,
    queryFn: async () => {
      const { data: rows, error: err } = await supabase.from("profiles").select("user_id, full_name").in("user_id", senderIds);
      if (err) throw err;
      return Object.fromEntries((rows ?? []).map((r) => [r.user_id, r.full_name ?? ""])) as Record<string, string>;
    },
  });

  if (isLoading) return <Loading />;
  if (error) return <LoadError error={error} />;
  if (!data?.length) return <Empty>No feedback yet. Riders send it from "Send feedback" in the menu.</Empty>;

  return (
    <div className="space-y-4">
      {data.map((f) => {
        const handled = f.status === "handled";
        return (
          <Card key={f.id} dim={handled}>
            <div className="min-w-0">
              <h3 className="text-base font-semibold" style={{ color: INK }}>
                {kindLabel(f.kind)}
              </h3>
              <Meta>
                <Link to={`/user/${f.user_id}`} className="underline">
                  {names[f.user_id] || "A rider"}
                </Link>
                ·<span>{ago(f.created_at)}</span>
                ·<span>{f.platform === "android" ? "App" : "Website"}</span>
                {f.screen_width && <>·<span className="font-mono tabular-nums">{f.screen_width}px</span></>}
                {f.app_release && <>·<span className="font-mono">{f.app_release.slice(0, 7)}</span></>}
                {handled && <>·<span>Handled</span></>}
              </Meta>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed" style={{ color: "hsl(var(--foreground) / 0.85)" }}>
              {f.message}
            </p>
            {f.page && (
              <Meta>
                <span>
                  From{" "}
                  <Link to={f.page} className="font-mono underline">
                    {f.page}
                  </Link>
                </span>
              </Meta>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                size="sm"
                variant={handled ? "outline" : "default"}
                disabled={moderate.isPending}
                onClick={() =>
                  moderate.mutate(
                    () => supabase.from("feedback").update({ status: handled ? "open" : "handled" }, { count: "exact" }).eq("id", f.id),
                    { onSuccess: () => toast.success(handled ? "Reopened" : "Marked handled") },
                  )
                }
              >
                {handled ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />} {handled ? "Reopen" : "Mark handled"}
              </Button>
              <Button size="sm" variant="ghost" asChild>
                <Link to={`/messages?with=${f.user_id}`}>Message rider</Link>
              </Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

/* ─── page ─── */

const SECTIONS: Array<{ key: Section; label: string; icon: React.ElementType }> = [
  { key: "flags", label: "Reports", icon: Flag },
  { key: "feedback", label: "Feedback", icon: MessageSquareText },
  { key: "stays", label: "Stays", icon: Home },
  { key: "places", label: "Places", icon: Mountain },
  { key: "help", label: "Help points", icon: Wrench },
  { key: "pins", label: "Pins", icon: MapPin },
  { key: "reports", label: "Road", icon: Construction },
  { key: "usage", label: "Usage", icon: Gauge },
];

const Admin = () => {
  const [section, setSection] = useState<Section>("stays");
  const { data: pendingStays = 0 } = usePendingCount();
  const { data: claims = [] } = useHostClaims();
  const { data: changes = [] } = useContactChanges();
  const { data: verification = [] } = useVerificationRequests();
  const pending = pendingStays + claims.length + changes.length + verification.length;
  const { data: unverifiedPlaces } = useUnverifiedPlaceCount();
  const { data: openReports } = useOpenReportCount();
  const { data: pendingHelpPhones } = usePendingHelpPhoneCount();
  const { data: feedback } = useFeedback();
  const openFeedback = feedback?.filter((f) => f.status === "open").length ?? 0;

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      <SEO title="Review submissions — Ridgeloom" description="Admin review of community submissions." />
      <Header />
      <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 pt-24 lg:pt-28 pb-16 space-y-6">
        <div>
          <h1 className="text-3xl" style={{ fontFamily: "'DM Serif Display', serif", color: INK }}>
            Review submissions
          </h1>
          <p className="mt-1 text-sm" style={{ color: MUTED }}>
            Reports are what people flagged as abusive, spam or wrong. Stays go live only after you approve them. Places,
            help points, pins and road reports are public as soon as they're added; remove anything wrong. A help point's phone number shows only after you approve it. A rider-added place is verified when you mark it or {CONFIRMATIONS_TO_VERIFY} other riders confirm it.
          </p>
        </div>

        <div className="flex gap-1 rounded-xl p-1 scroll-x no-scrollbar" style={{ background: "hsl(var(--foreground) / 0.05)" }} role="tablist">
          {SECTIONS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              role="tab"
              aria-selected={section === key}
              onClick={() => setSection(key)}
              className="flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-all"
              style={{
                background: section === key ? "hsl(var(--card))" : "transparent",
                color: section === key ? INK : MUTED,
                boxShadow: section === key ? "0 1px 3px hsl(var(--espresso) / 0.08)" : "none",
              }}
            >
              <Icon className="h-4 w-4" /> {label}
              {key === "flags" && !!openReports && (
                <span className="ml-1 rounded-full px-1.5 text-xs font-mono tabular-nums text-white" style={{ background: "hsl(var(--danger))" }}>
                  {openReports}
                </span>
              )}
              {key === "feedback" && !!openFeedback && (
                <span className="ml-1 rounded-full px-1.5 text-xs font-mono tabular-nums text-white" style={{ background: "hsl(var(--brand))" }}>
                  {openFeedback}
                </span>
              )}
              {key === "places" && !!unverifiedPlaces && (
                <span className="ml-1 rounded-full px-1.5 text-xs font-mono tabular-nums text-white" style={{ background: "hsl(var(--brand))" }}>
                  {unverifiedPlaces}
                </span>
              )}
              {key === "help" && !!pendingHelpPhones && (
                <span className="ml-1 rounded-full px-1.5 text-xs font-mono tabular-nums text-white" style={{ background: "hsl(var(--brand))" }}>
                  {pendingHelpPhones}
                </span>
              )}
              {key === "stays" && !!pending && (
                <span className="ml-1 rounded-full px-1.5 text-xs font-mono tabular-nums text-white" style={{ background: "hsl(var(--brand))" }}>
                  {pending}
                </span>
              )}
            </button>
          ))}
        </div>

        {section === "flags" && <ModerationQueue />}
        {section === "feedback" && <FeedbackSection />}
        {section === "stays" && <StaysSection />}
        {section === "places" && (
          <div className="space-y-6">
            <CafeReports />
            <PlacesSection />
          </div>
        )}
        {section === "help" && <HelpPointsSection />}
        {section === "pins" && <PinsSection />}
        {section === "reports" && <ReportsSection />}
        {section === "usage" && <UsageSection />}
      </div>
      <Footer />
    </div>
  );
};

export default Admin;
