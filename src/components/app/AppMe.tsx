/**
 * Me in the Android app (P11.8 B7, mockup 18-me): your cover photo under a
 * floating bar (the gear opens settings and more), your face, name and where
 * you ride from, three real counts, then rows that open each part of your
 * profile on its own screen (/me/trips, /me/documents …). The website keeps
 * its tabbed /me.
 *
 * Real data only. The mockup's "Emergency contacts · 2 people get your SOS"
 * isn't a thing Ridgeloom has (SOS alerts riders near you), so that row says
 * what SOS really does.
 */
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bike, Bookmark, FileText, Route, ShieldAlert, UserCog, Users } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { ListGroup, ListRow } from "@/components/app/ListRow";
import { supabase } from "@/integrations/supabase/client";
import { useActiveTrip } from "@/hooks/useHome";
import { useMyClubs } from "@/hooks/useClubs";
import { usePermitTracker } from "@/hooks/usePermitTracker";
import { tripTitle } from "@/lib/homeTrip";
import { useAppChrome } from "@/lib/native/appChrome";

/** The rider-on-a-mountain-road photo Home uses when you haven't set a cover. */
const DEFAULT_COVER = "/images/biker_himalayas.webp";
const ME_CHROME = { photoHeader: { solidAfter: 160 } };

interface MeProfile {
  full_name: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  location: string | null;
}

function useMeSummary(userId: string) {
  return useQuery({
    queryKey: ["me", "summary", userId],
    staleTime: 60_000,
    queryFn: async () => {
      const [profile, trips, saved] = await Promise.all([
        supabase.from("profiles").select("full_name, avatar_url, banner_url, location").eq("user_id", userId).maybeSingle(),
        supabase.from("trips").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("saved_items").select("item_id", { count: "exact", head: true }).eq("user_id", userId),
      ]);
      return {
        profile: (profile.data ?? null) as MeProfile | null,
        trips: trips.count ?? 0,
        saved: saved.count ?? 0,
      };
    },
  });
}

const Stat = ({ value, label, to }: { value: number | undefined; label: string; to: string }) => (
  <Link to={to} className="min-w-0 flex-1 rounded-2xl bg-card px-4 py-3.5 active:bg-muted" data-testid="me-stat">
    {value === undefined ? (
      <Skeleton className="h-7 w-8" />
    ) : (
      <span className="block font-display text-[1.75rem] leading-none tabular-nums text-foreground">{value}</span>
    )}
    <span className="mt-1.5 block truncate text-sm text-muted-foreground">{label}</span>
  </Link>
);

const AppMe = ({ user }: { user: User }) => {
  useAppChrome(ME_CHROME);
  const { data } = useMeSummary(user.id);
  const { data: trip } = useActiveTrip(user.id);
  const { data: clubs } = useMyClubs(user.id);
  const { permits } = usePermitTracker(user.id);

  const profile = data?.profile;
  const name = profile?.full_name?.trim() || user.email?.split("@")[0] || "Rider";
  const initial = name.charAt(0).toUpperCase();
  const where = [profile?.location?.trim(), clubs?.[0]?.name].filter(Boolean).join(" · ");
  const toApply = permits.filter((p) => p.status === "not_applied").length;

  return (
    <div className="pb-8" data-testid="app-me">
      {/* Cover: dark at the top for the floating bar, fading into the canvas. */}
      <div className="relative h-[200px] overflow-hidden" data-testid="me-cover">
        <img src={profile?.banner_url || DEFAULT_COVER} alt="" className="absolute inset-0 h-full w-full object-cover" decoding="async" />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgba(14,13,12,0.55) 0%, rgba(14,13,12,0.05) 40%, hsl(var(--background) / 0.85) 88%, hsl(var(--background)) 100%)" }}
        />
      </div>

      <div className="relative -mt-[76px] px-5">
        <Link to="/me/settings" aria-label="Edit your profile" className="inline-block rounded-full">
          <Avatar className="h-[88px] w-[88px] ring-4 ring-background">
            <AvatarImage src={profile?.avatar_url ?? undefined} alt="" className="object-cover" />
            <AvatarFallback className="bg-primary/20 font-display text-[2rem] text-primary">{initial}</AvatarFallback>
          </Avatar>
        </Link>
        {data ? (
          <h1 className="mt-4 truncate font-display text-[2rem] leading-[1.05] tracking-[-0.03em] text-foreground">{name}</h1>
        ) : (
          <Skeleton className="mt-4 h-8 w-40" />
        )}
        {where && <p className="mt-1.5 truncate text-[0.9375rem] text-muted-foreground">{where}</p>}

        <div className="mt-5 flex gap-2.5">
          <Stat value={data?.trips} label={data?.trips === 1 ? "Trip" : "Trips"} to="/me/trips" />
          <Stat value={data?.saved} label="Saved" to="/me/saved" />
          <Stat value={clubs?.length} label={clubs?.length === 1 ? "Club" : "Clubs"} to="/community?tab=clubs" />
        </div>

        <ListGroup className="mt-5">
          <ListRow
            icon={Route}
            label="My trips"
            hint={trip ? `Next: ${tripTitle(trip)}` : "Plan your first ride"}
            to="/me/trips"
          />
          <ListRow
            icon={FileText}
            label="Permits & documents"
            hint="Licence, RC, insurance, permits"
            tag={toApply ? `${toApply} to apply` : undefined}
            to="/me/documents"
          />
          <ListRow icon={Bookmark} label="Saved" hint="Places, stays and posts" to="/me/saved" />
          <ListRow icon={ShieldAlert} danger label="SOS and emergency" hint="Alerts riders near you, or call 112" to="/road" />
        </ListGroup>

        <ListGroup className="mt-4">
          <ListRow icon={Bike} label="Garage" hint="Your bikes" to="/me/garage" />
          <ListRow icon={Users} label="Friends" hint="Requests and who can find you" to="/me/friends" />
          <ListRow icon={UserCog} label="Profile and account" hint="Name, photo, interests, your data" to="/me/settings" />
        </ListGroup>
      </div>
    </div>
  );
};

export default AppMe;
