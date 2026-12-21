/**
 * /rentals, Rent a bike (S4): bike and car rental agencies on their own page,
 * reached from Plan (trip tools, the vehicle picker) and a row on Stays. Chips
 * for bikes or cars and who drives; agencies grouped by town, bikes first;
 * each row has WhatsApp (Ask the agency) and Call. No prices are listed, so
 * none are shown: the message asks.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Bike, Car, Home, IdCard, Info, SearchX } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { EmptyState, PageHeader } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import RentalRow from "@/components/rentals/RentalRow";
import { chipClass } from "@/components/stays/stayDisplay";
import { useRentals } from "@/hooks/useStays";
import { filterRentals, rentalsByTown, type DriveFilter, type VehicleFilter } from "@/lib/listings/rentals";
import { cn } from "@/lib/utils";

const Rentals = () => {
  const { rentals, isLoading, error } = useRentals();
  const [vehicle, setVehicle] = useState<VehicleFilter>("all");
  const [drive, setDrive] = useState<DriveFilter>("all");
  const [state, setState] = useState("all");

  const states = useMemo(() => [...new Set(rentals.map((a) => a.state))].sort(), [rentals]);
  const shown = useMemo(() => filterRentals(rentals, { vehicle, drive, state }), [rentals, vehicle, drive, state]);
  const towns = useMemo(() => rentalsByTown(shown), [shown]);
  const filtersOn = vehicle !== "all" || drive !== "all" || state !== "all";
  const count = (v: VehicleFilter) => filterRentals(rentals, { vehicle: v, drive, state }).length;

  const chip = (on: boolean, onClick: () => void, children: React.ReactNode, n?: number) => (
    <button type="button" aria-pressed={on} onClick={onClick} className={chipClass(on)}>
      {children}
      {n != null && <span className={cn("tabular-nums text-xs", on ? "text-secondary-foreground/70" : "text-muted-foreground")}>{n}</span>}
    </button>
  );

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Rent a bike or car in the Northeast — Ridgeloom"
        description="Bike and car rental agencies in Guwahati and around. Self-drive or with a driver. Call or WhatsApp them directly, with no commission."
      />
      <Header />
      <div className="pt-16 lg:pt-[4.5rem]">
        <PageHeader
          eyebrow="Plan"
          title="Rent a bike or car"
          compact={{ title: "Rent a bike", summary: `${rentals.length || ""} agencies · call or WhatsApp them directly`.trim() }}
          description="Rental agencies in the Northeast, most of them in Guwahati. Call or WhatsApp them directly: no booking platform, no commission."
        >
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter rentals">
            {chip(vehicle === "bike", () => setVehicle(vehicle === "bike" ? "all" : "bike"), <><Bike className="h-3.5 w-3.5" aria-hidden="true" />Bikes</>, count("bike"))}
            {chip(vehicle === "car", () => setVehicle(vehicle === "car" ? "all" : "car"), <><Car className="h-3.5 w-3.5" aria-hidden="true" />Cars</>, count("car"))}
            <span className="mx-0.5 my-2 w-px shrink-0 bg-border" aria-hidden="true" />
            {chip(drive === "self_drive", () => setDrive(drive === "self_drive" ? "all" : "self_drive"), "Self-drive")}
            {chip(drive === "with_driver", () => setDrive(drive === "with_driver" ? "all" : "with_driver"), "With driver")}
            {states.length > 1 && (
              <>
                <span className="mx-0.5 my-2 w-px shrink-0 bg-border" aria-hidden="true" />
                {states.map((s) => chip(state === s, () => setState(state === s ? "all" : s), s))}
              </>
            )}
          </div>
        </PageHeader>

        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 pb-24 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] lg:pb-12">
          <section aria-labelledby="rentals-results" className="min-w-0">
            {/* The count says something only once a chip is on; the summary above already has the total. */}
            <h2 id="rentals-results" className={cn("mb-3 text-sm text-muted-foreground", !filtersOn && !isLoading && "sr-only")} aria-live="polite">
              {isLoading ? "Loading agencies…" : `${shown.length} ${shown.length === 1 ? "agency" : "agencies"}`}
            </h2>

            {isLoading && (
              <div className="space-y-2" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-16 rounded-2xl" />
                ))}
              </div>
            )}

            {error && !isLoading && (
              <EmptyState icon={AlertTriangle} title="Couldn't load the rental agencies" description="Check your connection and try again." />
            )}

            {!isLoading && !error && shown.length === 0 && (
              <EmptyState
                icon={SearchX}
                title="No agency matches"
                description="Try bikes and cars, or either way of driving."
                action={
                  filtersOn
                    ? {
                        label: "Show all",
                        onClick: () => {
                          setVehicle("all");
                          setDrive("all");
                          setState("all");
                        },
                      }
                    : undefined
                }
              />
            )}

            <div className="space-y-5">
              {towns.map((t) => (
                <section key={`${t.town}|${t.state}`} aria-labelledby={`town-${t.town}`} data-testid="rental-town">
                  <h3 id={`town-${t.town}`} className="mb-2 flex items-baseline gap-2 text-[0.95rem] font-semibold text-foreground">
                    {t.town}
                    <span className="text-xs font-normal text-muted-foreground">
                      {t.state} · {t.agencies.length}
                    </span>
                  </h3>
                  <ul className="overflow-hidden rounded-2xl border border-border bg-card">
                    {t.agencies.map((a) => (
                      <RentalRow key={a.id} agency={a} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </section>

          <aside className="space-y-3 lg:sticky lg:top-[5.5rem] lg:self-start" aria-label="Before you rent">
            <div className="rounded-2xl border border-border bg-card p-4" data-testid="before-you-rent">
              <h2 className="mb-2 flex items-center gap-2 text-[0.95rem] font-semibold text-foreground">
                <Info className="h-4 w-4 text-primary" aria-hidden="true" />
                Before you rent
              </h2>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex gap-2">
                  <IdCard className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Carry your driving licence and an ID. Agencies ask for them at pickup.</span>
                </li>
                <li>Ask about the deposit, a helmet and riding gear before you pay.</li>
                <li>
                  Ask if the vehicle may go to Arunachal, Nagaland, Mizoram or Manipur. They need a permit, and some agencies say no.{" "}
                  <Link to="/permits" className="font-semibold text-primary underline-offset-4 hover:underline">
                    Permits
                  </Link>
                </li>
              </ul>
            </div>
            <Link to="/host" className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card p-3 hover:bg-muted">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Home className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">Run a rental?</span>
                <span className="block text-xs text-muted-foreground">List it free and talk to riders directly.</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Rentals;
