import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CloudRain, Snowflake, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import PlacesAutocomplete from "@/components/planner/PlacesAutocomplete";

/** Riding conditions by month for the region as a whole (IST months, 0 = January). */
function seasonNote(month: number) {
  if (month >= 5 && month <= 8) return { icon: CloudRain, text: "Monsoon: landslides and washouts are common. Check road reports before you ride." };
  if (month === 11 || month <= 1) return { icon: Snowflake, text: "Winter: high passes like Sela and Nathula can close after snowfall." };
  return { icon: Sun, text: "Dry season: the best months to ride most of the Northeast." };
}

/** Guest home hero: one photo, one promise, one search box. */
const HomeHero = () => {
  const navigate = useNavigate();
  const [destination, setDestination] = useState("");
  const now = new Date();
  const season = seasonNote(now.getMonth());
  const SeasonIcon = season.icon;
  const monthLabel = now.toLocaleDateString("en-IN", { month: "long" });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const to = destination.trim();
    navigate(to ? `/plan?${new URLSearchParams({ to }).toString()}` : "/plan");
  };

  return (
    <section aria-labelledby="home-hero-title" className="bg-background text-foreground">
      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 pb-8 pt-20 sm:gap-10 sm:px-6 sm:pb-14 sm:pt-28 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:pb-20 lg:pt-32">
        <div className="min-w-0">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary sm:mb-4">
            Northeast India · eight states · by road
          </p>
          <h1 id="home-hero-title" className="font-display text-4xl leading-[0.98] sm:text-6xl lg:text-7xl">
            The roads most people never take.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:mt-5 sm:text-lg">
            Plan the route, sort the permits, stay with local hosts and ride with people who know these hills.
          </p>

          <form
            onSubmit={submit}
            role="search"
            aria-label="Plan a trip"
            className="mt-5 grid max-w-xl gap-3 rounded-2xl border border-border bg-card p-3 shadow-[var(--shadow-md)] sm:mt-8 sm:grid-cols-[1fr_auto] sm:items-end sm:p-4"
          >
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="home-destination" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Where do you want to ride?
              </label>
              <PlacesAutocomplete
                inputId="home-destination"
                value={destination}
                onChange={setDestination}
                onPlaceSelect={(p) => setDestination(p.address || destination)}
                placeholder="Tawang, Ziro Valley, Cherrapunji…"
              />
            </div>
            <Button type="submit" className="h-10 gap-2">
              Plan this trip
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>

          <p className="mt-4 flex max-w-xl items-start gap-2 text-sm text-muted-foreground sm:mt-5">
            <SeasonIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="font-medium text-foreground">{monthLabel}.</span> {season.text}
            </span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm sm:gap-5">
            <Link to="/explore" className="inline-flex h-10 items-center rounded-full border border-border px-4 font-medium text-primary underline-offset-4 hover:underline desk:h-auto desk:rounded-none desk:border-0 desk:px-0">
              Browse places
            </Link>
            <Link to="/stays" className="inline-flex h-10 items-center rounded-full border border-border px-4 font-medium text-primary underline-offset-4 hover:underline desk:h-auto desk:rounded-none desk:border-0 desk:px-0">
              Find a homestay
            </Link>
          </div>
        </div>

        <div className="relative aspect-video overflow-hidden rounded-2xl bg-espresso sm:aspect-[4/3] sm:rounded-3xl lg:aspect-[4/5]">
          <img
            src="/images/biker_himalayas.webp"
            width={1376}
            height={768}
            alt="A rider on a winding mountain road in the Northeast"
            className="h-full w-full object-cover"
            loading="eager"
            // React 18 warns on camelCase fetchPriority; the lowercase spelling
            // renders the same attribute without the warning.
            {...{ fetchpriority: "high" }}
            decoding="async"
          />
        </div>
      </div>
    </section>
  );
};

export default HomeHero;
