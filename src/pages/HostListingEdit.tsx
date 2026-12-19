/**
 * /host/listings/:id (P5.4): a host edits their listing and reads its
 * enquiries. Changes go live at once, except new contact numbers on a live
 * listing, which wait for an admin check.
 * Admins can open any listing here too (seeded stays have no host yet): their
 * edits, numbers included, apply at once, and the host-only parts are hidden.
 */
import { useEffect, useId, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, Loader2, MessageCircle, Phone, PhoneCall, Save } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, PageHeader, TrustBadge, VerifiedHostBadge } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import LocationPicker from "@/components/maps/LocationPicker";
import PhotoManager from "@/components/host/PhotoManager";
import ListingReviews from "@/components/stays/ListingReviews";
import { isMapboxConfigured } from "@/config/mapbox";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useListingEnquiries, useSetEnquiryStatus, useUpdateListing, type HostEnquiry } from "@/hooks/useHost";
import { useStay } from "@/hooks/useStays";
import { formatEnquiryDate, nightsBetween } from "@/lib/listings/enquiry";
import {
  ENQUIRY_STATUSES,
  formFromListing,
  hasPendingContact,
  isEnquiryStatus,
  listingPatch,
  verifiedHostLine,
  type EnquiryStatus,
  type HostForm,
} from "@/lib/listings/host";
import { DRIVE_MODE_LABELS, type DriveMode } from "@/lib/listings/rentals";
import { listingPath, trustOf } from "@/lib/listings/stays";
import { NE_STATES, NETWORK_LABELS, STAY_TYPES, stayLabel, type NetworkReliability, type Stay, type StayType } from "@/types/stay";
import { cn } from "@/lib/utils";

const NO_ENQUIRIES: never[] = [];

const selectCls =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const HostListingEdit = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data: stay, isLoading, isError, refetch } = useStay(id ?? null);
  const { isAdmin, loading: adminLoading } = useIsAdmin();
  const isOwner = !!stay && !!user && stay.owner_id === user.id;

  let content: React.ReactNode;
  if (isLoading || adminLoading) {
    content = (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-6" aria-busy="true" aria-label="Loading listing">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  } else if (isError) {
    content = (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState icon={AlertTriangle} title="This listing couldn't load" action={{ label: "Try again", onClick: () => refetch() }} />
      </div>
    );
  } else if (!stay || (!isOwner && !isAdmin)) {
    content = (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="sr-only">Not your listing</h1>
        <EmptyState
          icon={AlertTriangle}
          title="This isn't one of your listings"
          description="You can edit listings you added as their host, or ones we've confirmed you run."
          action={{ label: "Host dashboard", to: "/host" }}
        />
      </div>
    );
  } else {
    content = <Editor key={stay.id} stay={stay} asAdmin={!isOwner} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <SEO title={`${stay?.name ?? "Listing"} — Host dashboard — Ridgeloom`} description="Edit your listing on Ridgeloom." />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">{content}</div>
      <Footer />
    </div>
  );
};

function Editor({ stay, asAdmin }: { stay: Stay; asAdmin: boolean }) {
  const uid = useId();
  const [form, setForm] = useState<HostForm>(() => formFromListing(stay));
  const [dirty, setDirty] = useState(false);
  const save = useUpdateListing(stay.id);
  const rental = stay.listing_type === "vehicle_rental";
  const live = stay.status === "verified";
  const f = (k: string) => `${uid}-${k}`;

  const set = <K extends keyof HostForm>(k: K, v: HostForm[K]) => {
    setForm((prev) => ({ ...prev, [k]: v }));
    setDirty(true);
  };

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = listingPatch(stay, form, asAdmin);
    if ("error" in r) {
      toast.error(r.error);
      return;
    }
    save.mutate(r.patch, {
      onSuccess: () => {
        setDirty(false);
        const waiting = r.patch.pending_host_phone != null || r.patch.pending_host_whatsapp != null;
        toast.success("Saved", {
          description: waiting
            ? "Your new number shows once we've checked it, usually within two days."
            : live
              ? "Your changes are live."
              : undefined,
        });
      },
      onError: (err) => toast.error(err.message),
    });
  };

  const cancelNumberChange = () =>
    save.mutate(
      { pending_host_phone: null, pending_host_whatsapp: null },
      {
        onSuccess: () => {
          setForm((p) => ({ ...p, phone: stay.host_phone ?? "", whatsapp: stay.host_whatsapp ?? "" }));
          toast.success("Number change cancelled");
        },
        onError: (err) => toast.error(err.message),
      },
    );

  return (
    <>
      <PageHeader
        entity
        back={asAdmin ? { to: "/admin", label: "Admin" } : { to: "/host", label: "Host dashboard" }}
        eyebrow={`${stayLabel(stay)} · ${stay.state}`}
        title={stay.name}
        actions={
          live ? (
            <Button asChild variant="outline">
              <Link to={listingPath(stay)}>View page</Link>
            </Button>
          ) : undefined
        }
      >
        <div className="flex flex-wrap gap-1.5">
          <TrustBadge status={trustOf(stay)} />
          {stay.host_verified_at && <VerifiedHostBadge detail={verifiedHostLine(stay)} />}
        </div>
        {asAdmin ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Editing as admin. Everything except name and village is optional; changes, numbers included, go live as soon as you save.
            {!live && " Not live yet: approve it from the admin page."}
            {" Once you save here, sheet imports leave this stay alone, so make later changes here too."}
          </p>
        ) : (
          !live && <p className="mt-2 text-sm text-muted-foreground">Not live yet. We'll call you to confirm, then travellers can see it.</p>
        )}
      </PageHeader>

      <div className="mx-auto w-full max-w-4xl space-y-10 px-4 pb-16 sm:px-6">
        {hasPendingContact(stay) && (
          <div
            className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
            role="note"
          >
            <p className="flex items-start gap-2 text-foreground">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                New contact number waiting for our check:{" "}
                {[
                  stay.pending_host_phone != null && `phone ${stay.pending_host_phone || "removed"}`,
                  stay.pending_host_whatsapp != null && `WhatsApp ${stay.pending_host_whatsapp || "removed"}`,
                ]
                  .filter(Boolean)
                  .join(", ")}
                . Travellers see the old one until then.
              </span>
            </p>
            <Button size="sm" variant="outline" onClick={cancelNumberChange} disabled={save.isPending} className="shrink-0">
              Cancel change
            </Button>
          </div>
        )}

        <EditSection title="Photos" description="The first photo is the cover. Photos save as soon as you add them.">
          <PhotoManager listing={stay} />
        </EditSection>

        <form onSubmit={submit} className="space-y-10" aria-label={`Edit ${stay.name}`}>
          <EditSection title="About">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={f("name")} label="Name">
                <Input id={f("name")} value={form.name} maxLength={120} onChange={(e) => set("name", e.target.value)} required />
              </Field>
              {!rental && (
                <Field id={f("kind")} label="Kind of stay">
                  <select id={f("kind")} className={selectCls} value={form.stay_type} onChange={(e) => set("stay_type", e.target.value)}>
                    {!form.stay_type && <option value="">Choose…</option>}
                    {(Object.keys(STAY_TYPES) as StayType[]).map((t) => (
                      <option key={t} value={t}>
                        {STAY_TYPES[t]}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </div>
            <Field id={f("desc")} label="Description" hint={`${form.description.length}/2000`}>
              <Textarea
                id={f("desc")}
                rows={5}
                maxLength={2000}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder={
                  rental
                    ? "What you rent, what's included, how pickup works."
                    : "Your home, your family, the food, what's nearby. In your own words."
                }
              />
            </Field>
            <Field id={f("season")} label="Season and opening" hint="optional">
              <Input
                id={f("season")}
                maxLength={200}
                value={form.season_note}
                onChange={(e) => set("season_note", e.target.value)}
                placeholder="e.g. Open all year. Road gets snow in January; call before coming."
              />
            </Field>
          </EditSection>

          {!rental && (
            <EditSection title="Prices" description="Per night, in rupees. Leave blank to say “ask the host”.">
              <div className="grid grid-cols-2 gap-4 sm:max-w-sm">
                <Field id={f("pmin")} label="From">
                  <Input
                    id={f("pmin")}
                    inputMode="numeric"
                    value={form.price_min}
                    onChange={(e) => set("price_min", e.target.value)}
                    placeholder="1500"
                  />
                </Field>
                <Field id={f("pmax")} label="Up to">
                  <Input
                    id={f("pmax")}
                    inputMode="numeric"
                    value={form.price_max}
                    onChange={(e) => set("price_max", e.target.value)}
                    placeholder="2500"
                  />
                </Field>
              </div>
            </EditSection>
          )}

          {!rental ? (
            <EditSection title="Biker truth" description="What riders ask before they come. Be honest; it builds trust.">
              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    ["has_bike_parking", "Bike parking"],
                    ["has_hot_water", "Hot water"],
                    ["has_fireplace", "Fireplace or heater"],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
                    <Checkbox checked={form[k]} onCheckedChange={(v) => set(k, v === true)} />
                    {label}
                  </label>
                ))}
              </div>
              <Field id={f("net")} label="Phone signal">
                <select
                  id={f("net")}
                  className={cn(selectCls, "sm:max-w-xs")}
                  value={form.network_reliability}
                  onChange={(e) => set("network_reliability", e.target.value)}
                >
                  {(Object.keys(NETWORK_LABELS) as NetworkReliability[]).map((n) => (
                    <option key={n} value={n}>
                      {n === "unknown" ? "Not sure" : NETWORK_LABELS[n]}
                    </option>
                  ))}
                </select>
              </Field>
            </EditSection>
          ) : (
            <EditSection title="Vehicles">
              <fieldset className="flex flex-wrap gap-3">
                <legend className="sr-only">What you rent</legend>
                {(["bike", "car"] as const).map((v) => (
                  <label key={v} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
                    <Checkbox
                      checked={form.vehicles.includes(v)}
                      onCheckedChange={(on) => set("vehicles", on === true ? [...form.vehicles, v] : form.vehicles.filter((x) => x !== v))}
                    />
                    {v === "bike" ? "Bikes and scooters" : "Cars"}
                  </label>
                ))}
              </fieldset>
              <Field id={f("drive")} label="Driving">
                <select
                  id={f("drive")}
                  className={cn(selectCls, "sm:max-w-xs")}
                  value={form.drive_mode}
                  onChange={(e) => set("drive_mode", e.target.value)}
                >
                  {(Object.keys(DRIVE_MODE_LABELS) as DriveMode[]).map((m) => (
                    <option key={m} value={m}>
                      {DRIVE_MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
              </Field>
            </EditSection>
          )}

          <EditSection
            title="Contact"
            description={
              asAdmin
                ? "Travellers call or WhatsApp these numbers directly."
                : live
                  ? "Travellers call or WhatsApp you directly. A new number shows after we've checked it."
                  : "Travellers call or WhatsApp you directly."
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={f("hname")} label="Host name" hint="optional">
                <Input id={f("hname")} maxLength={120} value={form.host_name} onChange={(e) => set("host_name", e.target.value)} />
              </Field>
              <Field id={f("comm")} label="Community" hint="optional">
                <Input
                  id={f("comm")}
                  maxLength={120}
                  value={form.host_community}
                  onChange={(e) => set("host_community", e.target.value)}
                  placeholder="e.g. Khasi, Monpa"
                />
              </Field>
              <Field id={f("phone")} label="Phone">
                <Input id={f("phone")} type="tel" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
              </Field>
              <Field id={f("wa")} label="WhatsApp" hint={rental ? "if different" : "optional"}>
                <Input id={f("wa")} type="tel" inputMode="tel" value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />
              </Field>
              <Field id={f("hours")} label="Hours" hint="optional">
                <Input
                  id={f("hours")}
                  maxLength={120}
                  value={form.hours}
                  onChange={(e) => set("hours", e.target.value)}
                  placeholder={rental ? "e.g. 8 am – 8 pm" : "e.g. Check-in after 1 pm"}
                />
              </Field>
              <Field id={f("web")} label="Website" hint="optional">
                <Input
                  id={f("web")}
                  type="url"
                  value={form.website}
                  onChange={(e) => set("website", e.target.value)}
                  placeholder="https://"
                />
              </Field>
            </div>
          </EditSection>

          <EditSection title="Where">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field id={f("village")} label="Village or town">
                <Input id={f("village")} maxLength={120} value={form.village} onChange={(e) => set("village", e.target.value)} required />
              </Field>
              <Field id={f("state")} label="State">
                <select id={f("state")} className={selectCls} value={form.state} onChange={(e) => set("state", e.target.value)}>
                  {NE_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id={f("addr")} label="Address or landmark" hint="optional">
                <Input id={f("addr")} maxLength={200} value={form.address} onChange={(e) => set("address", e.target.value)} />
              </Field>
            </div>
            {isMapboxConfigured && (
              <LocationPicker
                value={form.pin}
                onChange={(p) => set("pin", p)}
                initialQuery=""
                searchLabel="Search the village or a landmark"
                heightClassName="h-[280px] sm:h-[340px]"
              />
            )}
          </EditSection>

          <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-10 flex items-center justify-end gap-3 rounded-2xl border border-border bg-background/95 p-3 pr-[4.5rem] shadow-lg backdrop-blur lg:bottom-4 lg:pr-3">
            {/* Right padding on phones keeps Save clear of the floating guide button. */}
            <span className="mr-auto text-sm text-muted-foreground" aria-live="polite">
              {dirty ? "Unsaved changes" : "All changes saved"}
            </span>
            <Button type="submit" disabled={!dirty || save.isPending}>
              {save.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="mr-2 h-4 w-4" aria-hidden="true" />
              )}
              Save changes
            </Button>
          </div>
        </form>

        {!asAdmin && <Enquiries listingId={stay.id} rental={rental} />}

        {live && !asAdmin && (
          <section aria-labelledby="host-reviews-title" className="space-y-4">
            <div>
              <h2 id="host-reviews-title" className="font-display text-2xl text-foreground">
                Reviews
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                From travellers who contacted you through Ridgeloom. You can reply once to each, in public. Marking an enquiry Booked
                adds "Stay confirmed by host" to that traveller's review.
              </p>
            </div>
            <ListingReviews listing={stay} kind={rental ? "rental" : stayLabel(stay).toLowerCase()} myEnquiries={NO_ENQUIRIES} />
          </section>
        )}
      </div>
    </>
  );
}

function EditSection({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4" aria-label={title}>
      <div>
        <h2 className="font-display text-2xl text-foreground">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {hint && <span className="font-normal text-muted-foreground"> · {hint}</span>}
      </Label>
      {children}
    </div>
  );
}

function Enquiries({ listingId, rental }: { listingId: string; rental: boolean }) {
  const { data = [], isLoading, isError } = useListingEnquiries(listingId);
  const setStatus = useSetEnquiryStatus(listingId);
  const onStatus = (id: string, status: EnquiryStatus) =>
    setStatus.mutate({ id, status }, { onError: (err) => toast.error(err.message) });
  const open = data.filter((e) => e.status === "pending").length;
  return (
    <section aria-labelledby="enq-title" className="space-y-4">
      <div>
        <h2 id="enq-title" className="font-display text-2xl text-foreground">
          Enquiries
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed-in travellers who tapped Call or WhatsApp. The conversation itself is in your phone; match it by the reference, then
          mark where it stands so you don't lose track.
          {open > 0 && <span className="font-medium text-foreground"> {open} still new.</span>}
        </p>
      </div>
      {isLoading ? (
        <Skeleton className="h-24 w-full rounded-2xl" />
      ) : isError ? (
        <p className="text-sm text-destructive">Enquiries couldn't load. Refresh to try again.</p>
      ) : data.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No enquiries yet. Good photos and an honest description help travellers choose you.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {data.map((e) => (
            <EnquiryRow key={e.id} e={e} rental={rental} onStatus={onStatus} />
          ))}
        </ul>
      )}
    </section>
  );
}

function EnquiryRow({ e, rental, onStatus }: { e: HostEnquiry; rental: boolean; onStatus: (id: string, s: EnquiryStatus) => void }) {
  const selectId = useId();
  const nights = rental ? null : nightsBetween(e.start_date ?? undefined, e.end_date ?? undefined);
  const facts = [
    e.start_date && `${rental ? "Pickup" : "Check-in"} ${formatEnquiryDate(e.start_date)}`,
    e.end_date &&
      `${rental ? "Return" : "Check-out"} ${formatEnquiryDate(e.end_date)}${nights ? ` (${nights} night${nights === 1 ? "" : "s"})` : ""}`,
    e.guests && `${e.guests} ${e.guests === 1 ? "person" : "people"}`,
    e.destination && `Going to ${e.destination}`,
    e.drive_mode && (e.drive_mode === "with-driver" ? "With driver" : "Self-drive"),
  ].filter(Boolean);
  const Icon = e.channel === "call" ? PhoneCall : MessageCircle;
  return (
    <li className="flex gap-3 p-4 text-sm">
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", e.channel === "call" ? "text-primary" : "text-forest")} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-medium text-foreground">{e.channel === "call" ? "Tapped Call" : "WhatsApp message"}</span>
          <span className="text-xs text-muted-foreground">{formatEnquiryDate(e.created_at.slice(0, 10))}</span>
        </p>
        {facts.length > 0 && <p className="text-muted-foreground">{facts.join(" · ")}</p>}
        {e.message && <p className="mt-1 whitespace-pre-line text-foreground/90">“{e.message}”</p>}
        {e.channel !== "call" && <p className="mt-1 font-mono text-xs text-muted-foreground">ref {e.reference}</p>}
      </div>
      <div className="shrink-0">
        <label htmlFor={selectId} className="sr-only">
          Status of enquiry {e.reference}
        </label>
        <select
          id={selectId}
          value={isEnquiryStatus(e.status) ? e.status : "pending"}
          onChange={(ev) => isEnquiryStatus(ev.target.value) && onStatus(e.id, ev.target.value)}
          className={cn(
            "h-8 rounded-md border border-input bg-background px-2 text-xs",
            e.status === "pending" && "border-primary/50 font-medium text-primary",
            e.status === "booked" && "border-forest/50 font-medium text-forest",
          )}
        >
          {(Object.keys(ENQUIRY_STATUSES) as EnquiryStatus[]).map((k) => (
            <option key={k} value={k}>
              {ENQUIRY_STATUSES[k]}
            </option>
          ))}
        </select>
      </div>
    </li>
  );
}

export default HostListingEdit;
