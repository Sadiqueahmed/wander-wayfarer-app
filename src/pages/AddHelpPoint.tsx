/**
 * /road/help/add (P7.3): a rider adds a mechanic, puncture shop, towing
 * service, fuel station, ATM or hospital. It shows at once as community-added;
 * a phone number shows only after an admin checks it.
 * Prefill: ?kind=  ·  ?lat=&lng=
 */
import { useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Phone, Users } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { PageHeader } from "@/components/design";
import LocationPicker from "@/components/maps/LocationPicker";
import { KIND_ICONS } from "@/components/road/helpKindIcons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAddHelpPoint, useHelpPoints } from "@/hooks/useHelpPoints";
import {
  HELP_CONFIRMATIONS_TO_VERIFY,
  HELP_KINDS,
  HELP_NAME_MAX,
  HELP_NOTES_MAX,
  SERVES,
  addHelpPointErrorMessage,
  helpKind,
  isValidPhone,
  kmTo,
  type HelpKind,
  type Serves,
} from "@/lib/helpPoints";
import { NE_STATES, hasPhoneNumber, isInNortheast, placeFromAddress } from "@/lib/places";
import { cn } from "@/lib/utils";

const NEARBY_KM = 0.5;

function initialPin(params: URLSearchParams): [number, number] | null {
  const lat = Number(params.get("lat"));
  const lng = Number(params.get("lng"));
  return params.has("lat") && params.has("lng") && isInNortheast(lng, lat) ? [lng, lat] : null;
}

function initialKind(params: URLSearchParams): HelpKind | "" {
  const k = params.get("kind");
  return HELP_KINDS.some((h) => h.value === k) ? (k as HelpKind) : "";
}

const AddHelpPoint = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const add = useAddHelpPoint();
  const { data: points = [] } = useHelpPoints();

  const [pin, setPin] = useState<[number, number] | null>(() => initialPin(params));
  const [kind, setKind] = useState<HelpKind | "">(() => initialKind(params));
  const [name, setName] = useState("");
  const [state, setState] = useState("");
  const [area, setArea] = useState("");
  const [serves, setServes] = useState<Serves | "">("");
  const [open24h, setOpen24h] = useState(false);
  const [notes, setNotes] = useState("");
  const [phone, setPhone] = useState("");
  const [tried, setTried] = useState(false);

  // State and area follow the pin until the rider picks or types their own.
  const touched = useRef({ state: false, area: false });
  const suggest = (address: string | null | undefined) => {
    const guess = placeFromAddress(address);
    if (guess.state && !touched.current.state) setState(guess.state);
    if (!touched.current.area) setArea(guess.area ?? "");
  };

  // Points of the same kind already listed close to the pin.
  const nearby = useMemo(() => {
    if (!pin || !kind) return [];
    const here = { lng: pin[0], lat: pin[1] };
    return points
      .filter((p) => p.kind === kind)
      .map((p) => ({ p, km: kmTo(here, p) }))
      .filter((x) => x.km <= NEARBY_KM)
      .sort((a, b) => a.km - b.km)
      .slice(0, 3);
  }, [pin, kind, points]);

  const pinOutside = pin != null && !isInNortheast(pin[0], pin[1]);
  const errors = {
    pin: !pin ? "Drop a pin where it is." : pinOutside ? "The pin is outside Northeast India." : null,
    kind: !kind ? "Pick what kind of help it is." : null,
    name:
      name.trim().length < 2
        ? "Give it a name, like the shop sign or what locals call it."
        : hasPhoneNumber(name)
          ? "Put the phone number in the phone field."
          : null,
    state: !state ? "Pick the state." : null,
    notes: hasPhoneNumber(notes) ? "Put the phone number in the phone field." : null,
    phone: phone.trim() && !isValidPhone(phone) ? "That doesn't look like a phone number (10 to 13 digits)." : null,
  };
  const valid = Object.values(errors).every((e) => !e);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!valid || !pin || !kind) {
      toast.error("A few details are missing.");
      return;
    }
    add.mutate(
      { kind, name, state, area, notes, lngLat: pin, open24h, serves: serves || null, phone },
      {
        onSuccess: ({ phoneSaved }) => {
          if (phoneSaved === false) toast.error("Added, but the phone number didn't save. An admin can add it later.");
          else
            toast.success(
              phoneSaved
                ? "Added! The number shows once our team has checked it."
                : "Added! Riders can see it now, marked community-added until others confirm it.",
            );
          navigate("/road#help");
        },
        onError: (err) => toast.error(addHelpPointErrorMessage(err as { code?: string; message?: string; hint?: string }).message),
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
      <SEO title="Add a help point — Ridgeloom" description="Add a mechanic, puncture shop, fuel station, ATM or hospital for riders in Northeast India." />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          back={{ to: "/road#help", label: "On the road" }}
          eyebrow="Add a help point"
          title="Help the next rider find help"
          description={
            <>
              A mechanic who fixed your bike, a puncture shop, the last fuel pump before a pass, an ATM that works, a
              clinic. It shows straight away as <strong className="font-semibold text-foreground">community-added</strong>{" "}
              and is verified once {HELP_CONFIRMATIONS_TO_VERIFY} other riders confirm it.
            </>
          }
        />

        <form onSubmit={submit} noValidate className="mx-auto grid w-full max-w-6xl gap-8 px-4 pb-16 sm:px-6 lg:grid-cols-5">
          {/* ── 1. Where ── */}
          <fieldset className="min-w-0 space-y-4 lg:col-span-3">
            <legend className="mb-1 font-display text-2xl text-foreground">1. Where is it?</legend>
            <LocationPicker
              value={pin}
              onChange={setPin}
              onAddress={suggest}
              onPick={(r) => !name.trim() && setName(r.name.slice(0, HELP_NAME_MAX))}
              searchLabel="Search for the place or town"
            />
            {fieldError(errors.pin, "pin-error")}

            {nearby.length > 0 && kind && (
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm" role="status">
                <p className="mb-2 font-semibold text-foreground">
                  Already listed nearby: is it one of these? If so, confirm it on the road page instead.
                </p>
                <ul className="space-y-1">
                  {nearby.map(({ p, km }) => (
                    <li key={p.id}>
                      <span className="font-medium text-foreground">{p.name}</span>{" "}
                      <span className="text-muted-foreground">
                        · {helpKind(p.kind).label} · {Math.max(10, Math.round((km * 1000) / 10) * 10)} m away
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </fieldset>

          {/* ── 2. What ── */}
          <fieldset className="min-w-0 space-y-5 lg:col-span-2">
            <legend className="mb-1 font-display text-2xl text-foreground">2. What is it?</legend>

            <div className="space-y-2">
              <p id="kind-label" className="text-sm font-medium text-foreground">
                Kind of help
              </p>
              <div role="radiogroup" aria-labelledby="kind-label" className="grid grid-cols-2 gap-2">
                {HELP_KINDS.map((k) => {
                  const Icon = KIND_ICONS[k.value];
                  const active = kind === k.value;
                  return (
                    <button
                      key={k.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setKind(k.value)}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-xl border px-3 text-left text-sm transition-colors",
                        active ? "border-primary bg-primary/10 font-medium text-foreground ring-2 ring-primary/30" : "border-border bg-card hover:border-primary/40",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      {k.label}
                    </button>
                  );
                })}
              </div>
              {fieldError(errors.kind, "kind-error")}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="help-name">Name</Label>
              <Input
                id="help-name"
                value={name}
                maxLength={HELP_NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Tenzing Bike Works"
                aria-invalid={tried && !!errors.name}
                aria-describedby={tried && errors.name ? "name-error" : undefined}
              />
              {fieldError(errors.name, "name-error")}
            </div>

            {kind === "mechanic" && (
              <div className="space-y-1.5">
                <Label htmlFor="help-serves">Works on (optional)</Label>
                <Select value={serves} onValueChange={(v) => setServes(v as Serves)}>
                  <SelectTrigger id="help-serves">
                    <SelectValue placeholder="Choose…" />
                  </SelectTrigger>
                  <SelectContent>
                    {SERVES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="help-state">State</Label>
                <Select
                  value={state}
                  onValueChange={(v) => {
                    touched.current.state = true;
                    setState(v);
                  }}
                >
                  <SelectTrigger id="help-state" aria-invalid={tried && !!errors.state}>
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
              <div className="space-y-1.5">
                <Label htmlFor="help-area">Town or area (optional)</Label>
                <Input
                  id="help-area"
                  value={area}
                  maxLength={60}
                  onChange={(e) => {
                    touched.current.area = true;
                    setArea(e.target.value);
                  }}
                  placeholder="e.g. Bomdila"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox id="help-24h" checked={open24h} onCheckedChange={(v) => setOpen24h(v === true)} />
              <Label htmlFor="help-24h" className="font-normal">
                Open 24 hours
              </Label>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="help-notes">Anything riders should know? (optional)</Label>
              <Textarea
                id="help-notes"
                rows={3}
                maxLength={HELP_NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hours, what they fixed for you, cash only, last pump for 80 km…"
                aria-invalid={tried && !!errors.notes}
              />
              <p className="text-right text-xs tabular-nums text-muted-foreground">
                {notes.trim().length}/{HELP_NOTES_MAX}
              </p>
              {fieldError(errors.notes, "notes-error")}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="help-phone">Phone number (optional)</Label>
              <Input
                id="help-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                maxLength={20}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 98640 12345"
                aria-invalid={tried && !!errors.phone}
                aria-describedby="phone-help"
              />
              <p id="phone-help" className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <Phone className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                Only a business number. It shows once our team has checked it; until then only you can see it.
              </p>
              {fieldError(errors.phone, "phone-error")}
            </div>

            <div className="space-y-3 border-t border-border pt-5">
              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <Users className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Only add places you've used or seen open yourself. An admin can remove anything wrong.
              </p>
              <Button type="submit" className="w-full" disabled={add.isPending}>
                {add.isPending ? "Adding…" : "Add help point"}
              </Button>
            </div>
          </fieldset>
        </form>
      </div>
      <Footer />
    </div>
  );
};

export default AddHelpPoint;
