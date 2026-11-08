/**
 * /host (P5.4): the host dashboard. A host's listings with their views and
 * enquiries, open claims, and two ways in: list your place, or claim one
 * that's already on TripWeave. Free and zero commission.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, BedDouble, Clock, Eye, Home, MessageCircle, Pencil, Phone, PhoneCall, Search, ShieldCheck, Star, XCircle } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, PageHeader, StatPill, TrustBadge, VerifiedHostBadge } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import AddHomestayModal from "@/components/stays/AddHomestayModal";
import ClaimDialog from "@/components/host/ClaimDialog";
import VerifyHostDialog from "@/components/host/VerifyHostDialog";
import {
  STATS_DAYS,
  useClaimableListings,
  useListingStats,
  useMyClaims,
  useMyListings,
  useMyVerificationRequests,
  type VerificationRequest,
} from "@/hooks/useHost";
import { useStay } from "@/hooks/useStays";
import { hasPendingContact, listingPhotos, statsFor, verificationState, verifiedHostLine } from "@/lib/listings/host";
import { listingPath, placeLine, trustOf } from "@/lib/listings/stays";
import { stayLabel, type Stay } from "@/types/stay";

const Host = () => {
  const [params, setParams] = useSearchParams();
  const { data: listings = [], isLoading, isError, refetch } = useMyListings();
  const { data: claims = [] } = useMyClaims();
  const ids = useMemo(() => listings.map((l) => l.id), [listings]);
  const { data: stats } = useListingStats(ids);
  const { data: verification = [] } = useMyVerificationRequests();
  const [adding, setAdding] = useState(false);
  const [verifying, setVerifying] = useState<{ id: string; name: string } | null>(null);
  const [claiming, setClaiming] = useState<{ id: string; name: string } | null>(null);

  // /host?claim=<id> comes from "Is this your place?" on a listing page.
  const claimId = params.get("claim");
  const { data: toClaim } = useStay(claimId);
  useEffect(() => {
    if (toClaim && toClaim.status === "verified" && !toClaim.owner_id) setClaiming({ id: toClaim.id, name: toClaim.name });
  }, [toClaim]);
  const closeClaim = (open: boolean) => {
    if (open) return;
    setClaiming(null);
    if (claimId) {
      params.delete("claim");
      setParams(params, { replace: true });
    }
  };

  const openClaims = claims.filter((c) => c.status !== "approved");
  const claimedIds = new Set(claims.filter((c) => c.status === "pending").map((c) => c.listing_id));
  const hasListings = listings.length > 0;

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Host dashboard — TripWeave"
        description="Manage your homestay or rental on TripWeave: photos, prices and enquiries. Free, zero commission."
      />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          eyebrow="For hosts"
          title={hasListings ? "Your host dashboard" : "Host travellers on TripWeave"}
          description={
            hasListings
              ? `Keep your listing up to date and see who's interested. Numbers cover the last ${STATS_DAYS} days.`
              : "Riders and road travellers find you here and call or WhatsApp you directly. Free to list, zero commission, always."
          }
        />

        <div className="mx-auto w-full max-w-6xl space-y-12 px-4 pb-16 sm:px-6">
          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2" aria-busy="true" aria-label="Loading your listings">
              <Skeleton className="h-48 rounded-2xl" />
              <Skeleton className="h-48 rounded-2xl" />
            </div>
          ) : isError ? (
            <EmptyState
              icon={AlertTriangle}
              title="Your listings couldn't load"
              description="Check your connection and try again."
              action={{ label: "Try again", onClick: () => refetch() }}
            />
          ) : (
            hasListings && (
              <section aria-labelledby="listings-title">
                <h2 id="listings-title" className="mb-4 font-display text-2xl text-foreground">
                  Your listings
                </h2>
                <ul className="grid gap-4 sm:grid-cols-2">
                  {listings.map((l) => (
                    <li key={l.id} className="min-w-0">
                      <HostListingCard
                        listing={l}
                        stats={statsFor(stats, l.id)}
                        requests={verification}
                        onVerify={() => setVerifying({ id: l.id, name: l.name })}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )
          )}

          {openClaims.length > 0 && (
            <section aria-labelledby="claims-title">
              <h2 id="claims-title" className="mb-3 font-display text-2xl text-foreground">
                Your claims
              </h2>
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {openClaims.map((c) => (
                  <li key={c.id} className="flex items-start gap-3 p-4 text-sm">
                    {c.status === "pending" ? (
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{c.stays?.name ?? "A listing"}</p>
                      <p className="text-muted-foreground">
                        {c.status === "pending"
                          ? `We'll call to confirm it's you, then it appears above. Sent ${new Date(c.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}.`
                          : "We couldn't confirm this one. If it's yours, send a new claim with a number we can reach."}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="start-title">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
              {hasListings ? "Another place?" : "Get started"}
            </p>
            <h2 id="start-title" className="mb-4 font-display text-2xl text-foreground">
              {hasListings ? "Add or claim another listing" : "Two ways to start"}
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="flex flex-col rounded-2xl border border-border bg-card p-6">
                <Home className="mb-3 h-6 w-6 text-primary" aria-hidden="true" />
                <h3 className="font-display text-xl text-foreground">List your place</h3>
                <p className="mb-5 mt-1 flex-1 text-sm text-muted-foreground">
                  A homestay, campsite or guesthouse that isn't on TripWeave yet. Takes a minute; we call you before it goes live.
                </p>
                <Button onClick={() => setAdding(true)} className="self-start">
                  List your place
                </Button>
              </div>
              <ClaimSearch claimed={claimedIds} onClaim={setClaiming} />
            </div>
          </section>
        </div>
      </div>

      <AddHomestayModal open={adding} onOpenChange={setAdding} asHost />
      <ClaimDialog listing={claiming} onOpenChange={closeClaim} />
      <VerifyHostDialog listing={verifying} onOpenChange={(open) => !open && setVerifying(null)} />
      <Footer />
    </div>
  );
};

function HostListingCard({
  listing: l,
  stats,
  requests,
  onVerify,
}: {
  listing: Stay;
  stats: ReturnType<typeof statsFor>;
  requests: VerificationRequest[];
  onVerify: () => void;
}) {
  const cover = listingPhotos(l)[0];
  const live = l.status === "verified";
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex gap-4 p-5">
        {cover ? (
          <img src={cover} alt="" className="h-20 w-20 shrink-0 rounded-xl bg-muted object-cover" loading="lazy" decoding="async" />
        ) : (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground" aria-hidden="true">
            <BedDouble className="h-7 w-7" />
          </div>
        )}
        <div className="min-w-0">
          <h3 className="truncate font-display text-xl text-foreground">{l.name}</h3>
          <p className="truncate text-sm text-muted-foreground">
            {stayLabel(l)} · {placeLine(l)}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <TrustBadge status={trustOf(l)} />
            {l.host_verified_at && <VerifiedHostBadge detail={verifiedHostLine(l)} />}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 px-5">
        <StatPill size="sm" icon={Eye} value={stats.views} label={stats.views === 1 ? "view" : "views"} />
        <StatPill size="sm" icon={MessageCircle} tone="forest" value={stats.whatsapp} label="WhatsApp" />
        <StatPill size="sm" icon={PhoneCall} tone="amber" value={stats.calls} label={stats.calls === 1 ? "call" : "calls"} />
        {l.review_count > 0 && l.rating != null && (
          <StatPill size="sm" icon={Star} value={Number(l.rating).toFixed(1)} label={`${l.review_count} review${l.review_count === 1 ? "" : "s"}`} />
        )}
      </div>

      <div className="mt-3 space-y-1 px-5 text-xs text-muted-foreground">
        {!live && <p>Not live yet: we'll call you to confirm, then travellers can see it and get in touch.</p>}
        {hasPendingContact(l) && (
          <p className="flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5" aria-hidden="true" /> New contact number waiting for our check.
          </p>
        )}
        {!l.photos.length && <p>Listings with photos get more enquiries. Add a few from Edit.</p>}
      </div>

      <VerificationStrip listing={l} requests={requests} onVerify={onVerify} />

      <div className="mt-auto flex gap-2 p-5 pt-4">
        <Button asChild size="sm">
          <Link to={`/host/listings/${l.id}`}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Edit and enquiries
          </Link>
        </Button>
        {live && (
          <Button asChild size="sm" variant="outline">
            <Link to={listingPath(l)}>View page</Link>
          </Button>
        )}
      </div>
    </article>
  );
}

/** Where this listing stands with the Verified host badge, and the way to ask for it. */
function VerificationStrip({ listing, requests, onVerify }: { listing: Stay; requests: VerificationRequest[]; onVerify: () => void }) {
  const state = verificationState(listing, requests);
  if (state.kind === "not_live") return null;
  const box = "mx-5 mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs";
  if (state.kind === "verified")
    return (
      <p className={`${box} border-forest/30 bg-forest/5 text-foreground`}>
        <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
        <span>{verifiedHostLine(listing)}. Travellers see the badge on your page.</span>
      </p>
    );
  if (state.kind === "pending")
    return (
      <p className={`${box} border-border text-muted-foreground`}>
        <Clock className="mt-px h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>
          Verified host: requested{" "}
          {new Date(state.since).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}. We'll WhatsApp you to set up the call.
        </span>
      </p>
    );
  return (
    <div className={`${box} flex-col border-dashed border-border sm:flex-row sm:items-center sm:justify-between`}>
      <p className="flex items-start gap-2 text-muted-foreground">
        <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
        <span>
          {state.kind === "eligible"
            ? "Show travellers who they'll stay with: get the Verified host badge with a short video call."
            : `${state.kind === "revoked" ? "Your badge was removed" : "We couldn't verify you last time"}${state.reason ? `: ${state.reason}` : "."}`}
        </span>
      </p>
      <Button size="sm" variant="outline" className="shrink-0" onClick={onVerify}>
        {state.kind === "eligible" ? "Get verified" : "Ask again"}
      </Button>
    </div>
  );
}

function ClaimSearch({ claimed, onClaim }: { claimed: Set<string>; onClaim: (l: { id: string; name: string }) => void }) {
  const [q, setQ] = useState("");
  const { data: results = [], isFetching } = useClaimableListings(q);
  const searched = q.trim().length >= 2;
  return (
    <div className="flex flex-col rounded-2xl border border-border bg-card p-6">
      <Search className="mb-3 h-6 w-6 text-primary" aria-hidden="true" />
      <h3 className="font-display text-xl text-foreground">Already on TripWeave?</h3>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">
        Find your listing and claim it. We call the number on it to confirm it's you.
      </p>
      <label htmlFor="claim-search" className="sr-only">
        Search by name or village
      </label>
      <Input
        id="claim-search"
        type="search"
        placeholder="Search by name or village"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoComplete="off"
      />
      {searched && (
        <ul className="mt-3 divide-y divide-border" aria-live="polite" aria-busy={isFetching}>
          {results.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium text-foreground">{r.name}</p>
                <p className="truncate text-muted-foreground">
                  {stayLabel(r)} · {placeLine(r)}
                </p>
              </div>
              {claimed.has(r.id) ? (
                <span className="shrink-0 text-xs text-muted-foreground">Claim sent</span>
              ) : (
                <Button size="sm" variant="outline" className="shrink-0" onClick={() => onClaim({ id: r.id, name: r.name })}>
                  This is mine
                </Button>
              )}
            </li>
          ))}
          {!isFetching && results.length === 0 && (
            <li className="py-3 text-sm text-muted-foreground">
              No unclaimed listing matches. If it isn't on TripWeave yet, list it instead.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

export default Host;
