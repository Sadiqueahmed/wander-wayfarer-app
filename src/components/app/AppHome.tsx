/**
 * Home in the Android app (P11.8 B2), from the 02-home and 03-home-guest mockups
 * with the v2.1 changes: no quick tiles and no SOS tile (SOS is a long press on
 * the Ride tab), and a road alert is one line inside the trip block, only when a
 * live report mentions the trip. The website's Home is unchanged.
 *
 * Built for real states: no trip yet, a trip with no dates, no alerts (the usual
 * case today), a guest. The app bar floats over the photo until you scroll
 * (AppTopBar), so the photo starts at the very top.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatDistanceToNowStrict } from "date-fns";
import { ArrowRight, ChevronRight, Navigation } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import PhotoCredit from "@/components/PhotoCredit";
import PhotoCard from "@/components/app/PhotoCard";
import { placeImage, type PhotoCreditInfo } from "@/data/placePhotos";
import { useActiveTrip, useFeaturedPlaces, useRoadAlerts, useTripPhoto } from "@/hooks/useHome";
import { tripEyebrow, tripFacts, tripTitle } from "@/lib/homeTrip";
import { tripStage } from "@/lib/trips/tripStage";
import { NE_STATES, placePath, placeTypeLabel } from "@/lib/places";
import { cn } from "@/lib/utils";
import { useAppChrome } from "@/lib/native/appChrome";

/** The rider-on-a-mountain-road photo the launch screen uses (our own, no credit needed). */
const DEFAULT_PHOTO = { src: "/images/biker_himalayas.webp" };

const ROOT_BRIDGE = {
  src: "/images/destinations/root-bridge.webp",
  credit: {
    author: "Arshiya Urveeja Bose",
    license: "CC BY 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Living_root_bridges,_Nongriat_village,_Meghalaya2.jpg",
  } satisfies PhotoCreditInfo,
};

const SEVERITY: Record<string, string> = { critical: "Critical", high: "High", moderate: "Moderate", low: "Low" };

/** A full-bleed photo that fades into the canvas, with its content at the foot. */
const HomeHero = ({
  image,
  height,
  label,
  children,
}: {
  image: { src: string; credit?: PhotoCreditInfo };
  height: string;
  label: string;
  children: ReactNode;
}) => (
  <section aria-label={label} className={cn("relative overflow-hidden", height)} data-testid="app-home-hero">
    <img
      src={image.src}
      alt=""
      className="absolute inset-0 h-full w-full object-cover"
      loading="eager"
      decoding="async"
      {...{ fetchpriority: "high" }}
    />
    {/* Dark at the top for the floating app bar, clear in the middle, the canvas at the foot. */}
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        background:
          "linear-gradient(180deg, rgba(14,13,12,0.6) 0%, rgba(14,13,12,0) 24%, rgba(14,13,12,0.1) 46%, hsl(var(--background) / 0.92) 84%, hsl(var(--background)) 100%)",
      }}
    />
    <div className="absolute inset-x-5 bottom-4 dark:[text-shadow:0_1px_10px_rgba(0,0,0,0.45)]">
      {children}
      {image.credit && <PhotoCredit photo={image.credit} className="mt-3 text-[0.6875rem] opacity-80" />}
    </div>
  </section>
);

const Eyebrow = ({ children }: { children: ReactNode }) => (
  <p className="text-xs font-bold uppercase tracking-[0.09em] text-primary">{children}</p>
);

/* ───────────────────────── Signed in ───────────────────────── */

/** Home's photo header: the bar turns solid once the photo has mostly scrolled away. */
const HOME_CHROME = { photoHeader: { solidAfter: 200 } };

export const AppSignedInHome = ({ user, below }: { user: User; below: (hasTrip: boolean) => ReactNode }) => {
  useAppChrome(HOME_CHROME);
  const { data: trip, isLoading } = useActiveTrip(user.id);
  const { data: photo } = useTripPhoto(trip?.end_location);
  const { data: alerts } = useRoadAlerts(trip ?? null, 4);
  const alert = trip ? alerts?.find((a) => a.onRoute) : undefined;

  return (
    <>
      <HomeHero image={photo ?? DEFAULT_PHOTO} height="h-[min(446px,62svh)]" label={trip ? "Your trip" : "Plan a trip"}>
        {isLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading your trip">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-9 w-4/5" />
            <Skeleton className="h-[3.25rem] w-full rounded-2xl" />
          </div>
        ) : trip ? (
          <div data-testid="home-trip">
            <Eyebrow>{tripEyebrow(trip)}</Eyebrow>
            <h1 className="mt-2 line-clamp-2 font-display text-[2rem] leading-[1.04] tracking-[-0.035em] text-foreground">{tripTitle(trip)}</h1>
            {tripFacts(trip).length > 0 && (
              <p className="mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[0.84rem] tabular-nums text-foreground/80">
                {tripFacts(trip).map((f) => (
                  <span key={f}>{f}</span>
                ))}
              </p>
            )}
            {alert && (
              <Link
                to="/road/conditions"
                data-testid="home-trip-alert"
                className="mt-3.5 flex min-h-11 items-center gap-3 rounded-2xl bg-danger/15 px-3.5 py-2.5 active:bg-danger/25"
              >
                <span aria-hidden="true" className="mx-1 h-2.5 w-2.5 shrink-0 rounded-full bg-danger shadow-[0_0_0_5px_hsl(var(--danger)/0.22)]" />
                <span className="min-w-0 flex-1 truncate text-sm">
                  <b className="font-semibold text-foreground">{alert.route_name}</b>
                  <span className="text-muted-foreground">
                    {" · "}
                    {SEVERITY[alert.severity] ?? "Reported"} · {formatDistanceToNowStrict(new Date(alert.created_at), { addSuffix: true })}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            )}
            <Button asChild className="mt-4 h-[3.25rem] w-full gap-2 rounded-2xl text-base font-bold">
              {/* A draft goes back to Plan where it was left (T0.2); a made plan opens the trip. */}
              <Link to={tripStage(trip) === "draft" ? `/plan?trip=${trip.id}` : `/trips/${trip.id}`}>
                {tripStage(trip) === "draft" ? "Keep planning" : "Open trip"}
                <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        ) : (
          <div data-testid="home-no-trip">
            <Eyebrow>No trip planned yet</Eyebrow>
            <h1 className="mt-2 font-display text-[2rem] leading-[1.04] tracking-[-0.035em] text-foreground">Where are you riding next?</h1>
            <p className="mt-2 text-[0.92rem] leading-normal text-foreground/80">Pick a start and an end. We'll work out the route, permits and fuel stops.</p>
            <Button asChild className="mt-4 h-[3.25rem] w-full gap-2 rounded-2xl text-base font-bold">
              <Link to="/plan">
                Plan a trip
                <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </HomeHero>
      {below(!!trip)}
    </>
  );
};

/* ───────────────────────── Guest ───────────────────────── */

/** "Places riders love", filtered by state with chips (03-home-guest). */
const PlacesRidersLove = () => {
  const { data: places, isLoading, isError } = useFeaturedPlaces(24);
  const [state, setState] = useState<string | null>(null);

  const states = useMemo(() => NE_STATES.filter((s) => places?.some((p) => p.state === s.value)), [places]);
  const shown = (places ?? []).filter((p) => !state || p.state === state);

  if (isError || (!isLoading && (places?.length ?? 0) === 0)) return null;

  const chip = (on: boolean) =>
    cn(
      "inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-[0.95rem] font-semibold transition-colors",
      on ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground active:bg-muted",
    );

  return (
    <section aria-labelledby="riders-love-title" className="space-y-4" data-testid="places-riders-love">
      {states.length > 1 && (
        <div role="group" aria-label="Filter by state" className="flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
          <button type="button" className={chip(state === null)} aria-pressed={state === null} onClick={() => setState(null)}>
            All
          </button>
          {states.map((s) => (
            <button key={s.value} type="button" className={chip(state === s.value)} aria-pressed={state === s.value} onClick={() => setState(s.value)}>
              {s.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between px-5">
        <h2 id="riders-love-title" className="font-display text-[1.375rem] text-foreground">
          Places riders love
        </h2>
        <Link to="/explore" className="-mr-2 inline-flex h-11 items-center px-2 text-[0.95rem] font-semibold text-foreground">
          Explore
        </Link>
      </div>
      <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-1 [scrollbar-width:none]" aria-label="Places riders love">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => (
              <li key={i} className="shrink-0">
                <Skeleton className="h-[220px] w-44 rounded-3xl" />
              </li>
            ))
          : shown.map((p) => (
              <li key={p.id} className="shrink-0 snap-start">
                <PhotoCard
                  to={placePath(p)}
                  name={p.name}
                  sub={p.state ?? placeTypeLabel(p.category)}
                  image={placeImage(p)}
                  cardCredit
                  className="h-[220px] w-44"
                />
              </li>
            ))}
      </ul>
    </section>
  );
};

export const AppGuestHome = ({ below }: { below: ReactNode }) => {
  useAppChrome(HOME_CHROME);
  return (
    <>
      <HomeHero image={ROOT_BRIDGE} height="h-[min(400px,56svh)]" label="Ridgeloom">
        <Eyebrow>8 states · one plan</Eyebrow>
        <h1 className="mt-2 font-display text-[2.125rem] leading-[1.04] tracking-[-0.04em] text-foreground">Ride the Northeast</h1>
        <p className="mt-2 text-[0.92rem] leading-normal text-foreground/80">Real routes with the permits, fuel and cash stops you'll need.</p>
      </HomeHero>
      <div className="space-y-6 pt-1">
        <div className="px-5">
          <Link
            to="/auth?redirect=%2F"
            data-testid="home-guest-signin"
            className="flex items-center gap-3.5 rounded-[1.125rem] border border-border bg-card px-4 py-3.5 active:bg-muted"
          >
            <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-muted text-primary">
              <Navigation className="h-[22px] w-[22px]" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-[0.95rem] font-semibold text-foreground">Sign in to ride together</b>
              <small className="mt-0.5 block text-[0.8125rem] text-muted-foreground">Save trips, share your ride, SOS to your group.</small>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        </div>
        <PlacesRidersLove />
      </div>
      {below}
    </>
  );
};
