/**
 * Dev-only gallery of the design-system components (/dev/kit).
 * Not routed in production builds. Sample content here is illustrative and
 * never reaches users.
 */
import { useState } from "react";
import { Bike, CalendarDays, Compass, Flame, Fuel, Gauge, Home, Locate, MapPin, Route, ShowerHead, Signal, Tent } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLACE_PHOTOS } from "@/data/placePhotos";
import { NE_STATES } from "@/types/stay";
import {
  EmptyState,
  FilterBar,
  ListingCard,
  MapPanel,
  PageHeader,
  PlaceCard,
  Section,
  Sheet,
  StatPill,
  TripCard,
} from "@/components/design";

const photo = (name: string, alt: string) => {
  const p = PLACE_PHOTOS[name];
  return { src: p.src, alt, credit: p };
};

const DesignKit = () => {
  const [state, setState] = useState("all");
  const [types, setTypes] = useState<string[]>(["homestay"]);
  const [query, setQuery] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background pb-24">
      <PageHeader
        eyebrow="Design system"
        title="Component kit"
        description="Every shared component in one place, on tokens only. Check it at desktop width and 375px, light and dark."
        back={{ to: "/", label: "Home" }}
        actions={
          <>
            <Button variant="outline" onClick={() => document.documentElement.classList.toggle("dark")}>
              Toggle dark
            </Button>
            <Button onClick={() => setSheetOpen(true)}>Open sheet</Button>
          </>
        }
      >
        <div className="flex flex-wrap gap-2">
          <StatPill icon={CalendarDays} value="4 days" label="Duration" tone="amber" />
          <StatPill icon={Route} value="312 km" label="Distance" tone="river" />
          <StatPill icon={Fuel} value="₹2,400" label="Fuel est." tone="forest" />
          <StatPill icon={Gauge} value="6" label="Stops" tone="clay" size="sm" />
        </div>
      </PageHeader>

      <Section id="filters" eyebrow="FilterBar" title="Filters" tone="muted">
        <div className="space-y-4">
          <FilterBar
            label="Filter by state"
            value={state}
            onChange={setState}
            search={{ value: query, onChange: setQuery, placeholder: "Search places" }}
            options={[{ value: "all", label: "All states" }, ...NE_STATES.map((s) => ({ value: s, label: s }))]}
          />
          <FilterBar
            label="Listing type"
            multiple
            value={types}
            onChange={setTypes}
            options={[
              { value: "homestay", label: "Homestays", icon: Home, count: 12 },
              { value: "camp", label: "Camps", icon: Tent, count: 3 },
              { value: "bike", label: "Bike rentals", icon: Bike, count: 0 },
            ]}
            trailing={<Button variant="outline" size="sm">Map</Button>}
          />
        </div>
      </Section>

      <Section id="places" eyebrow="PlaceCard" title="Places" link={{ to: "/destinations", label: "See all" }}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <PlaceCard
            name="Ziro Valley"
            region="Arunachal Pradesh"
            kind="Valley"
            season="Mar–May"
            description="Pine-ringed rice fields, home of the Apatani people."
            image={photo("Ziro Valley", "Green rice fields in Ziro Valley")}
            trust="verified"
            to="/destinations"
            actions={<Button size="sm" variant="outline">Add to trip</Button>}
          />
          <PlaceCard name="A viewpoint a rider added" region="Nagaland" kind="Viewpoint" trust="community" to="/destinations" />
          <div className="space-y-3">
            <PlaceCard layout="row" name="Tawang Monastery" region="Arunachal Pradesh" kind="Monastery" image={photo("Tawang", "Tawang monastery")} trust="verified" to="/destinations" />
            <PlaceCard layout="row" name="Pending spot" region="Meghalaya" kind="Waterfall" trust="pending" />
          </div>
        </div>
      </Section>

      <Section id="listings" eyebrow="ListingCard" title="Stays & local" tone="muted">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ListingCard
            title="Riverside bamboo homestay"
            typeLabel="Homestay"
            typeIcon={Home}
            location="Majuli, Assam"
            image={photo("Majuli Island", "River and fields on Majuli")}
            trust="verified"
            price={{ min: 1200, max: 1800, unit: "night" }}
            host={{ name: "Host name", note: "Host · 0% commission" }}
            features={[
              { icon: Bike, label: "Bike parking" },
              { icon: ShowerHead, label: "Hot water" },
              { icon: Flame, label: "Fireplace", available: false },
              { icon: Signal, label: "Good signal" },
            ]}
            actions={<Button size="sm" className="flex-1">WhatsApp host</Button>}
          />
          <ListingCard title="Royal Enfield rental" typeLabel="Bike rental" typeIcon={Bike} location="Guwahati, Assam" trust="community" price={{ min: 1500, unit: "day" }} />
          <ListingCard title="Hill camp" typeLabel="Camp" typeIcon={Tent} location="Dzukou, Nagaland" trust="pending" />
        </div>
      </Section>

      <Section id="trips" eyebrow="TripCard" title="Trips">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TripCard
            title="Guwahati to Tawang"
            from="Guwahati"
            to="Tawang"
            startDate="2027-03-12"
            endDate="2027-03-18"
            stops={5}
            distanceKm={512}
            status="planned"
            image={photo("Tawang", "Tawang monastery")}
            href="/plan"
          />
          <TripCard title="Shillong loop" from="Shillong" to="Cherrapunji" startDate="2027-02-27" endDate="2027-03-02" stops={3} distanceKm={118.4} status="active" />
          <TripCard title="Untitled trip" status="draft" />
        </div>
      </Section>

      <Section id="map" eyebrow="MapPanel" title="Map" tone="muted">
        <div className="grid gap-4 lg:grid-cols-2">
          <MapPanel title="Route" collapsibleOnMobile toolbar={<Button size="icon" variant="outline" aria-label="Locate me"><Locate className="h-4 w-4" /></Button>}>
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              <MapPin className="mr-1.5 h-4 w-4" /> Map renders here
            </div>
          </MapPanel>
          <MapPanel title="No WebGL" unavailable>
            <div />
          </MapPanel>
        </div>
      </Section>

      <Section id="empty" eyebrow="EmptyState" title="Empty states">
        <div className="grid gap-4 sm:grid-cols-2">
          <EmptyState icon={Compass} title="No places here yet" description="Know a spot worth the ride? Add it and the community will confirm it." action={{ label: "Add a place", onClick: () => undefined }} />
          <EmptyState icon={Bike} title="No rides planned" description="Group rides people organise will show up here." />
        </div>
      </Section>

      <Section id="inverse" eyebrow="Section tone" title="Inverse band" description="For editorial moments: festivals, a featured story." tone="inverse" link={{ to: "/community", label: "Read stories" }} />

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Trip tools"
        description="Bottom sheet on phones, side panel on desktop."
        footer={<Button className="w-full sm:w-auto" onClick={() => setSheetOpen(false)}>Done</Button>}
      >
        <div className="space-y-3">
          {["Weather", "Permits", "Fuel stops", "Export"].map((t) => (
            <div key={t} className="rounded-xl border border-border bg-card p-4 text-sm">{t}</div>
          ))}
        </div>
      </Sheet>
    </div>
  );
};

export default DesignKit;
