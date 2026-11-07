/**
 * /explore/add (P3.3): a rider puts a place on the map. Find it by search,
 * tap the map or use your location, then add the basics. It shows straight
 * away as "Community-added, unverified" until 3 other riders confirm it.
 * Prefill: ?name=  (from search)  ·  ?lat=&lng=  (from a map)
 */
import { lazy, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Crosshair, Loader2, MapPin, Search, Users } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { MapPanel, PageHeader } from "@/components/design";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useAddPlace } from "@/hooks/useAddPlace";
import { useExplorePlaces } from "@/hooks/useExplorePlaces";
import { haversineKm } from "@/lib/geo/corridor";
import { reverseGeocode, searchPlaces, type GeocodeResult } from "@/lib/mapbox/geocoding";
import {
  CONFIRMATIONS_TO_VERIFY,
  MONTHS,
  NE_STATES,
  PLACE_TYPES,
  addPlaceErrorMessage,
  hasPhoneNumber,
  isInNortheast,
  placeFromAddress,
  placePath,
  type PlaceType,
} from "@/lib/places";

const PinPickerMap = lazy(() => import("@/components/place/PinPickerMap"));

const ANY = "any";
const DESC_MIN = 20;
const DESC_MAX = 600;
const NEARBY_KM = 3;

function initialPin(params: URLSearchParams): [number, number] | null {
  const lat = Number(params.get("lat"));
  const lng = Number(params.get("lng"));
  return params.has("lat") && params.has("lng") && isInNortheast(lng, lat) ? [lng, lat] : null;
}

const AddPlace = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const add = useAddPlace();
  const { data: places = [] } = useExplorePlaces();

  const [pin, setPin] = useState<[number, number] | null>(() => initialPin(params));
  const [flyKey, setFlyKey] = useState(0);
  const [name, setName] = useState(() => (params.get("name") ?? "").slice(0, 80));
  const [category, setCategory] = useState<PlaceType | "">("");
  const [state, setState] = useState("");
  const [area, setArea] = useState("");
  const [description, setDescription] = useState("");
  const [bestFrom, setBestFrom] = useState(ANY);
  const [bestTo, setBestTo] = useState(ANY);
  const [rider, setRider] = useState(false);
  const [tried, setTried] = useState(false);
  const [duplicateSlug, setDuplicateSlug] = useState<string | null>(null);

  // Search
  const [query, setQuery] = useState(() => params.get("name") ?? "");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(() => {
      searchPlaces(q, { limit: 5 })
        .then((r) => !cancelled && setResults(r.filter((x) => isInNortheast(x.lng, x.lat))))
        .catch(() => !cancelled && setResults([]))
        .finally(() => !cancelled && setSearching(false));
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  // State and area are suggested from the pin. A suggestion follows the pin
  // when it moves; anything the rider picked or typed stays.
  const touched = useRef({ state: false, area: false });
  const suggest = (address: string | null | undefined) => {
    const guess = placeFromAddress(address);
    if (guess.state && !touched.current.state) setState(guess.state);
    if (!touched.current.area) setArea(guess.area ?? "");
  };
  // A search pick already carries its address; only dropped or dragged pins need a lookup.
  const skipLookup = useRef(false);

  useEffect(() => {
    if (!pin) return;
    if (skipLookup.current) {
      skipLookup.current = false;
      return;
    }
    let cancelled = false;
    reverseGeocode(pin[1], pin[0]).then((r) => !cancelled && r && suggest(r.address));
    return () => {
      cancelled = true;
    };
  }, [pin]);

  const pickResult = (r: GeocodeResult) => {
    skipLookup.current = true;
    suggest(r.address);
    setPin([r.lng, r.lat]);
    setFlyKey((k) => k + 1);
    setResults([]);
    setQuery(r.name);
    if (!name.trim()) setName(r.name.slice(0, 80));
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      toast.error("Your browser can't share your location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const p: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        if (!isInNortheast(p[0], p[1])) {
          toast.error("You seem to be outside Northeast India. Search or tap the map instead.");
          return;
        }
        setPin(p);
        setFlyKey((k) => k + 1);
      },
      () => {
        setLocating(false);
        toast.error("Couldn't get your location. Search or tap the map instead.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  // Places already listed close to the pin, to avoid duplicates.
  const nearby = useMemo(() => {
    if (!pin) return [];
    return places
      .filter((p) => p.lngLat)
      .map((p) => ({ p, km: haversineKm({ lng: pin[0], lat: pin[1] }, { lng: p.lngLat![0], lat: p.lngLat![1] }) }))
      .filter((x) => x.km <= NEARBY_KM)
      .sort((a, b) => a.km - b.km)
      .slice(0, 4);
  }, [pin, places]);

  const pinOutside = pin != null && !isInNortheast(pin[0], pin[1]);
  const bestTime = bestFrom !== ANY && bestTo !== ANY ? `${bestFrom}-${bestTo}` : "";
  const errors = {
    pin: !pin ? "Drop a pin where the place is." : pinOutside ? "The pin is outside Northeast India." : null,
    name:
      name.trim().length < 2
        ? "Give the place a name."
        : hasPhoneNumber(name)
          ? "Please leave out phone numbers."
          : null,
    category: !category ? "Pick what kind of place it is." : null,
    state: !state ? "Pick the state." : null,
    description:
      description.trim().length < DESC_MIN
        ? `Tell riders a little about it (at least ${DESC_MIN} characters).`
        : hasPhoneNumber(description)
          ? "Please leave out phone numbers. Stays and contacts go through Stays."
          : null,
  };
  const valid = Object.values(errors).every((e) => !e);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setDuplicateSlug(null);
    if (!valid || !user || !pin || !category) {
      toast.error("A few details are missing.");
      return;
    }
    add.mutate(
      {
        userId: user.id,
        place: { name, category, state, area, description, bestTime, bikerFriendly: rider, lngLat: pin },
      },
      {
        onSuccess: (slug) => {
          toast.success("Added! It's on the map as community-added until other riders confirm it.");
          navigate(placePath({ slug }));
        },
        onError: (err) => {
          const { message, existingSlug } = addPlaceErrorMessage(err as { code?: string; message?: string; hint?: string });
          if (existingSlug) setDuplicateSlug(existingSlug);
          toast.error(message);
        },
      },
    );
  };

  const fieldError = (msg: string | null, id: string) =>
    tried && msg ? (
      <p id={id} className="text-xs text-danger">
        {msg}
      </p>
    ) : null;

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Add a place — TripWeave" description="Put a place in Northeast India on the TripWeave map for other riders." />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          back={{ to: "/explore", label: "All places" }}
          eyebrow="Add a place"
          title="Put a place on the map"
          description={
            <>
              A waterfall off the highway, a viewpoint, a village worth the detour. It shows up straight away as{" "}
              <strong className="font-semibold text-foreground">community-added</strong> and is marked verified once{" "}
              {CONFIRMATIONS_TO_VERIFY} other riders confirm it.
            </>
          }
        />

        <form onSubmit={submit} noValidate className="mx-auto grid w-full max-w-6xl gap-8 px-4 pb-16 sm:px-6 lg:grid-cols-5">
          {/* ── 1. Where ── */}
          <fieldset className="min-w-0 space-y-4 lg:col-span-3">
            <legend className="mb-1 font-display text-2xl text-foreground">1. Where is it?</legend>
            <div className="relative">
              <Label htmlFor="place-search" className="sr-only">
                Search for the place or a town near it
              </Label>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="place-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search the place or a town near it"
                className="pl-9"
                autoComplete="off"
                aria-controls="place-search-results"
              />
              {searching && (
                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden="true" />
              )}
              {results.length > 0 && (
                <ul
                  id="place-search-results"
                  className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-border bg-popover shadow-lg"
                >
                  {results.map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => pickResult(r)}
                        className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm hover:bg-muted focus-visible:bg-muted"
                      >
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block font-medium text-foreground">{r.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">{r.address}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <MapPanel
              title={pin ? "Drag the pin to fine-tune" : "Or tap the map where it is"}
              heightClassName="h-[320px] sm:h-[420px]"
              toolbar={
                <Button type="button" size="sm" variant="secondary" onClick={locateMe} disabled={locating}>
                  {locating ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Crosshair className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  I'm here now
                </Button>
              }
            >
              <PinPickerMap value={pin} onChange={setPin} flyKey={flyKey} />
            </MapPanel>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {pin ? `Pin at ${pin[1].toFixed(5)}, ${pin[0].toFixed(5)}` : "No pin yet."}
            </p>
            {fieldError(errors.pin, "pin-error")}

            {(nearby.length > 0 || duplicateSlug) && (
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm" role="status">
                <p className="mb-2 font-semibold text-foreground">Is it one of these? They're already on TripWeave.</p>
                <ul className="space-y-1">
                  {duplicateSlug && !nearby.some((n) => n.p.slug === duplicateSlug) && (
                    <li>
                      <Link to={`/explore/${duplicateSlug}`} className="font-medium text-primary hover:underline">
                        The existing place →
                      </Link>
                    </li>
                  )}
                  {nearby.map(({ p, km }) => (
                    <li key={p.id}>
                      <Link to={placePath(p)} className="font-medium text-primary hover:underline">
                        {p.name}
                      </Link>{" "}
                      <span className="text-muted-foreground">· {km < 1 ? "under 1 km" : `${Math.round(km)} km`} away</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </fieldset>

          {/* ── 2. What ── */}
          <fieldset className="min-w-0 space-y-5 lg:col-span-2">
            <legend className="mb-1 font-display text-2xl text-foreground">2. What is it?</legend>

            <div className="space-y-1.5">
              <Label htmlFor="place-name">Name</Label>
              <Input
                id="place-name"
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Dzükou Valley"
                aria-invalid={tried && !!errors.name}
                aria-describedby={tried && errors.name ? "name-error" : undefined}
              />
              {fieldError(errors.name, "name-error")}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="place-type">Kind of place</Label>
                <Select value={category} onValueChange={(v) => setCategory(v as PlaceType)}>
                  <SelectTrigger id="place-type" aria-invalid={tried && !!errors.category}>
                    <SelectValue placeholder="Choose…" />
                  </SelectTrigger>
                  <SelectContent>
                    {PLACE_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldError(errors.category, "type-error")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="place-state">State</Label>
                <Select
                  value={state}
                  onValueChange={(v) => {
                    touched.current.state = true;
                    setState(v);
                  }}
                >
                  <SelectTrigger id="place-state" aria-invalid={tried && !!errors.state}>
                    <SelectValue placeholder="Choose…" />
                  </SelectTrigger>
                  <SelectContent>
                    {NE_STATES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldError(errors.state, "state-error")}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="place-area">District or nearest town (optional)</Label>
              <Input id="place-area" value={area} maxLength={60} onChange={(e) => {
                  touched.current.area = true;
                  setArea(e.target.value);
                }}
                placeholder="e.g. Kohima"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="place-desc">What should riders know?</Label>
              <Textarea
                id="place-desc"
                rows={5}
                maxLength={DESC_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What it is, how to get there, the state of the road, anything to watch for."
                aria-invalid={tried && !!errors.description}
                aria-describedby="desc-count"
              />
              <p id="desc-count" className="text-right text-xs tabular-nums text-muted-foreground">
                {description.trim().length}/{DESC_MAX}
              </p>
              {fieldError(errors.description, "desc-error")}
            </div>

            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium text-foreground">Best time to go (optional)</legend>
              <div className="flex items-center gap-2">
                <Select value={bestFrom} onValueChange={setBestFrom}>
                  <SelectTrigger aria-label="From month" className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY}>From…</SelectItem>
                    {MONTHS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">to</span>
                <Select value={bestTo} onValueChange={setBestTo}>
                  <SelectTrigger aria-label="To month" className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY}>To…</SelectItem>
                    {MONTHS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </fieldset>

            <div className="flex items-center gap-2">
              <Checkbox id="place-rider" checked={rider} onCheckedChange={(v) => setRider(v === true)} />
              <Label htmlFor="place-rider" className="font-normal">
                The road there is fine on a bike
              </Label>
            </div>

            <div className="space-y-3 border-t border-border pt-5">
              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <Users className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Your name shows as the person who added it. No phone numbers or contacts here; homestays go through Stays.
              </p>
              <Button type="submit" className="w-full" disabled={add.isPending}>
                {add.isPending ? "Adding…" : "Add to the map"}
              </Button>
            </div>
          </fieldset>
        </form>
      </div>
      <Footer />
    </div>
  );
};

export default AddPlace;
