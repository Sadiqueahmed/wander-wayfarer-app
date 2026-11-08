/**
 * AddHomestayModal — 60-second crowdsource submission for remote homestays.
 * Inserts into `public.stays` as `pending`; an admin verifies before it goes public.
 * A map pin is required (P5.2) so the stay shows on the map and in night halts;
 * it suggests the village and state unless the user typed their own.
 */
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Bike, ShowerHead, Flame, Loader2, Send, CheckCircle2, LogIn } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { useSubmitStay } from "@/hooks/useStays";
import LocationPicker from "@/components/maps/LocationPicker";
import { isMapboxConfigured } from "@/config/mapbox";
import { isInNortheast, placeFromAddress } from "@/lib/places";
import {
  NE_STATES,
  STAY_TYPES,
  listingTypeForStay,
  NETWORK_LABELS,
  type NEState,
  type StayType,
  type NetworkReliability,
} from "@/types/stay";

const PHONE_RE = /^\+?[0-9 ]{7,16}$/;

const EMPTY = {
  name: "",
  village: "",
  state: "Meghalaya" as NEState,
  stay_type: "homestay" as StayType,
  description: "",
  price_min: "",
  price_max: "",
  host_name: "",
  host_community: "",
  host_phone: "",
  host_whatsapp: "",
  has_bike_parking: false,
  has_hot_water: false,
  has_fireplace: false,
  network_reliability: "unknown" as NetworkReliability,
};

const inputCls = "w-full rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand/40";
const inputStyle = { background: "hsl(var(--card))", border: "1px solid hsl(var(--foreground) / 0.12)", color: "hsl(var(--foreground))" };

const Field = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => (
  <label className="block">
    <span className="text-xs font-medium mb-1 block" style={{ color: "hsl(var(--foreground))" }}>
      {label}
      {hint && <span className="font-normal" style={{ color: "hsl(var(--muted-foreground))" }}> · {hint}</span>}
    </span>
    {children}
  </label>
);

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The person adding it runs the place (P5.4): they become its host once it's approved. */
  asHost?: boolean;
}

const AddHomestayModal = ({ open, onOpenChange, asHost = false }: Props) => {
  const { user } = useAuth();
  const submit = useSubmitStay();
  const [form, setForm] = useState(EMPTY);
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [done, setDone] = useState(false);
  // Pin suggestions never overwrite what the user typed or picked. A search
  // pick names the village; a dropped pin only fills it when it's empty (its
  // address is usually a district or road, not the village).
  const touched = useRef({ village: false, state: false });
  const suggestPlace = (guess: { village?: string | null; state?: string | null; fromSearch?: boolean }) => {
    const state = NE_STATES.find((s) => s === guess.state);
    setForm((f) => ({
      ...f,
      village:
        guess.village && !touched.current.village && (guess.fromSearch || !f.village.trim())
          ? guess.village.slice(0, 120)
          : f.village,
      state: state && !touched.current.state ? state : f.state,
    }));
  };

  const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setForm(EMPTY);
      setPin(null);
      touched.current = { village: false, state: false };
      setDone(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const village = form.village.trim();
    if (name.length < 2 || village.length < 2) {
      toast.error("Add the stay's name and village.");
      return;
    }
    // Without a Mapbox token there's no map or search, so the pin can't be asked for.
    if (isMapboxConfigured && (!pin || !isInNortheast(pin[0], pin[1]))) {
      toast.error("Drop a pin where the stay is, or search its village.");
      return;
    }
    const phone = form.host_phone.trim();
    if (asHost && !phone) {
      toast.error("Add your phone number so we can call to confirm it's your place.");
      return;
    }
    const whatsapp = form.host_whatsapp.trim();
    if ((phone && !PHONE_RE.test(phone)) || (whatsapp && !PHONE_RE.test(whatsapp))) {
      toast.error("Phone numbers can only contain digits, spaces and a leading +.");
      return;
    }
    const priceMin = form.price_min ? parseInt(form.price_min, 10) : null;
    const priceMax = form.price_max ? parseInt(form.price_max, 10) : null;
    if (priceMin != null && priceMax != null && priceMax < priceMin) {
      toast.error("The maximum price must be at least the minimum price.");
      return;
    }

    submit.mutate(
      {
        name,
        village,
        state: form.state,
        stay_type: form.stay_type,
        listing_type: listingTypeForStay(form.stay_type),
        description: form.description.trim() || null,
        price_min: priceMin,
        price_max: priceMax,
        host_name: form.host_name.trim() || null,
        host_community: form.host_community.trim() || null,
        host_phone: phone || null,
        host_whatsapp: whatsapp || null,
        has_bike_parking: form.has_bike_parking,
        has_hot_water: form.has_hot_water,
        has_fireplace: form.has_fireplace,
        network_reliability: form.network_reliability,
        latitude: pin ? pin[1] : null,
        longitude: pin ? pin[0] : null,
        owner_id: asHost && user ? user.id : null,
      },
      {
        onSuccess: () => setDone(true),
        onError: (err) => toast.error(err instanceof Error ? err.message : "Couldn't submit the homestay."),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        className="max-w-lg max-h-[90vh] overflow-y-auto"
        style={{ background: "hsl(var(--background))", borderColor: "hsl(var(--foreground) / 0.08)" }}
      >
        <DialogHeader>
          <DialogTitle style={{ color: "hsl(var(--foreground))", fontFamily: "'DM Serif Display', serif", fontWeight: 400 }}>
            {asHost ? "List your place" : "Add a Homestay"}
          </DialogTitle>
          <DialogDescription style={{ color: "hsl(var(--muted-foreground))" }}>
            {asHost
              ? "Takes about a minute. We call you on the number you give before it goes live, then you can add photos and keep it up to date from your host dashboard."
              : "Know a family that hosts travelers? Takes about a minute. We check every listing before it goes public."}
          </DialogDescription>
        </DialogHeader>

        {!user ? (
          <div className="text-center py-6">
            <p className="text-sm mb-4" style={{ color: "hsl(var(--muted-foreground))" }}>
              Sign in to add a homestay.
            </p>
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium"
              style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
            >
              <LogIn className="h-4 w-4" /> Sign in
            </Link>
          </div>
        ) : done ? (
          <div className="text-center py-6">
            <div
              className="inline-flex items-center justify-center w-14 h-14 rounded-full mb-4"
              style={{ background: "hsl(var(--safe) / 0.1)" }}
            >
              <CheckCircle2 className="h-7 w-7" style={{ color: "hsl(var(--safe))" }} />
            </div>
            <h3 className="text-lg font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              Thank you
            </h3>
            <p className="text-sm mt-2 max-w-xs mx-auto" style={{ color: "hsl(var(--muted-foreground))" }}>
              {asHost
                ? "We'll call you to confirm, then it goes live. It's already on your host dashboard, where you can add photos."
                : `Your homestay is waiting for review. You'll see it in the hub marked "Awaiting review" until it's verified.`}
            </p>
            <button
              onClick={() => close(false)}
              className="mt-6 px-6 py-2.5 rounded-xl text-sm font-medium"
              style={{ background: "hsl(var(--foreground) / 0.06)", color: "hsl(var(--foreground))" }}
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Stay name">
                <input
                  className={inputCls}
                  style={inputStyle}
                  value={form.name}
                  maxLength={120}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="e.g. Nanu's Bamboo Home"
                  required
                />
              </Field>
              <Field label="Village / town">
                <input
                  className={inputCls}
                  style={inputStyle}
                  value={form.village}
                  maxLength={120}
                  onChange={(e) => {
                    touched.current.village = true;
                    set("village", e.target.value);
                  }}
                  placeholder="e.g. Ziro"
                  required
                />
              </Field>
              <Field label="State">
                <select
                  className={inputCls}
                  style={inputStyle}
                  value={form.state}
                  onChange={(e) => {
                    touched.current.state = true;
                    set("state", e.target.value as NEState);
                  }}
                >
                  {NE_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Type">
                <select
                  className={inputCls}
                  style={inputStyle}
                  value={form.stay_type}
                  onChange={(e) => set("stay_type", e.target.value as StayType)}
                >
                  {Object.entries(STAY_TYPES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {isMapboxConfigured && (
              <fieldset className="space-y-2">
                <legend className="mb-1 text-xs font-medium text-foreground">
                  Where is it? <span className="font-normal text-muted-foreground">· search the village, then drag the pin to the house</span>
                </legend>
                <LocationPicker
                  value={pin}
                  onChange={setPin}
                  searchLabel="Search the village or a landmark"
                  heightClassName="h-[240px] sm:h-[260px]"
                  onAddress={(address) => {
                    const g = placeFromAddress(address);
                    suggestPlace({ village: g.area, state: g.state });
                  }}
                  onPick={(r) => suggestPlace({ village: r.name, state: placeFromAddress(r.address).state, fromSearch: true })}
                />
              </fieldset>
            )}

            <Field label="What makes it special?" hint="optional">
              <textarea
                className={`${inputCls} resize-none`}
                style={inputStyle}
                rows={3}
                maxLength={2000}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Meals included, river view, how to find it…"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Price from" hint="₹/night">
                <input
                  className={`${inputCls} font-mono tabular-nums`}
                  style={inputStyle}
                  inputMode="numeric"
                  value={form.price_min}
                  onChange={(e) => set("price_min", e.target.value.replace(/\D/g, ""))}
                  placeholder="800"
                />
              </Field>
              <Field label="Price to" hint="₹/night">
                <input
                  className={`${inputCls} font-mono tabular-nums`}
                  style={inputStyle}
                  inputMode="numeric"
                  value={form.price_max}
                  onChange={(e) => set("price_max", e.target.value.replace(/\D/g, ""))}
                  placeholder="1500"
                />
              </Field>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Host name" hint="optional">
                <input
                  className={inputCls}
                  style={inputStyle}
                  maxLength={120}
                  value={form.host_name}
                  onChange={(e) => set("host_name", e.target.value)}
                />
              </Field>
              <Field label="Host community" hint="optional">
                <input
                  className={inputCls}
                  style={inputStyle}
                  maxLength={120}
                  value={form.host_community}
                  onChange={(e) => set("host_community", e.target.value)}
                  placeholder="e.g. Apatani"
                />
              </Field>
              <Field label="Phone" hint={asHost ? "we call to confirm" : "optional"}>
                <input
                  className={`${inputCls} font-mono tabular-nums`}
                  style={inputStyle}
                  type="tel"
                  value={form.host_phone}
                  onChange={(e) => set("host_phone", e.target.value)}
                  placeholder="+91 98xxx xxxxx"
                />
              </Field>
              <Field label="WhatsApp" hint="optional">
                <input
                  className={`${inputCls} font-mono tabular-nums`}
                  style={inputStyle}
                  type="tel"
                  value={form.host_whatsapp}
                  onChange={(e) => set("host_whatsapp", e.target.value)}
                  placeholder="+91 98xxx xxxxx"
                />
              </Field>
            </div>

            <div>
              <span className="text-xs font-medium mb-2 block" style={{ color: "hsl(var(--foreground))" }}>
                Biker truth
              </span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["has_bike_parking", Bike, "Gated bike parking"],
                    ["has_hot_water", ShowerHead, "Running hot water"],
                    ["has_fireplace", Flame, "Evening fireplace"],
                  ] as const
                ).map(([key, Icon, label]) => {
                  const on = form[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set(key, !on)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                      style={{
                        background: on ? "hsl(var(--brand) / 0.12)" : "hsl(var(--card))",
                        color: on ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
                        border: `1px solid ${on ? "hsl(var(--brand) / 0.35)" : "hsl(var(--foreground) / 0.12)"}`,
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" /> {label}
                    </button>
                  );
                })}
                <select
                  aria-label="Mobile network"
                  className="rounded-lg px-3 py-1.5 text-xs outline-none"
                  style={inputStyle}
                  value={form.network_reliability}
                  onChange={(e) => set("network_reliability", e.target.value as NetworkReliability)}
                >
                  {Object.entries(NETWORK_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submit.isPending}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium disabled:opacity-50"
              style={{ background: "hsl(var(--secondary))", color: "hsl(var(--paper))" }}
            >
              {submit.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Submitting…
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" /> Submit for review
                </>
              )}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AddHomestayModal;
