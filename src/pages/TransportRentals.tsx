import { useState } from "react";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Car,
  Bike,
  Shield,
  Fuel,
  Luggage,
  Snowflake,
  Mountain,
  Star,
  MapPin,
  AlertTriangle,
  MessageCircle,
  Users,
  CheckCircle,
  Info,
  Phone,
  Calendar,
} from "lucide-react";

/* ── Vehicle Data ──────────────────────────────── */
interface Vehicle {
  id: string;
  name: string;
  category: string;
  tagline: string;
  pricePerDay: number;
  image: string;
  features: { icon: React.ElementType; label: string }[];
  badges: string[];
  seats: number;
  transmission: string;
  fuelType: string;
}

const VEHICLES: Vehicle[] = [
  {
    id: "thar",
    name: "Mahindra Thar",
    category: "Adventure",
    tagline: "Built for the mountains. Born for the Northeast.",
    pricePerDay: 3500,
    image: "/placeholder.svg",
    features: [
      { icon: Mountain, label: "4×4 Drive" },
      { icon: Snowflake, label: "Heated Seats" },
      { icon: Luggage, label: "Luggage Space" },
    ],
    badges: ["Unlimited KMs", "No Security Deposit"],
    seats: 4,
    transmission: "Manual / Auto",
    fuelType: "Diesel",
  },
  {
    id: "swift",
    name: "Maruti Swift / Baleno",
    category: "Budget",
    tagline: "Comfortable, fuel-efficient city & highway rides.",
    pricePerDay: 1800,
    image: "/placeholder.svg",
    features: [
      { icon: Fuel, label: "High Mileage" },
      { icon: Luggage, label: "Boot Space" },
      { icon: Shield, label: "Airbags" },
    ],
    badges: ["Unlimited KMs", "No Security Deposit"],
    seats: 5,
    transmission: "Manual / AMT",
    fuelType: "Petrol",
  },
  {
    id: "himalayan",
    name: "Royal Enfield Himalayan",
    category: "Biker",
    tagline: "The ultimate Northeast road-trip machine.",
    pricePerDay: 1500,
    image: "/placeholder.svg",
    features: [
      { icon: Mountain, label: "Off-road Ready" },
      { icon: Luggage, label: "Saddle Bags" },
      { icon: Shield, label: "ABS Braking" },
    ],
    badges: ["Unlimited KMs", "Helmet Included"],
    seats: 2,
    transmission: "Manual",
    fuelType: "Petrol",
  },
];

/* ── Taxi Union Alert states ──────────────────── */
const TAXI_UNION_STATES = ["meghalaya", "arunachal pradesh", "arunachal"];

const WHATSAPP_NUMBER = "919876543210"; // placeholder

/* ── Component ──────────────────────────────────── */
const TransportRentals = () => {
  const [withDriver, setWithDriver] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [destination, setDestination] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [bookingOpen, setBookingOpen] = useState(false);

  const showTaxiAlert =
    destination.length > 0 &&
    TAXI_UNION_STATES.some((s) =>
      destination.toLowerCase().includes(s)
    );

  const handleWhatsAppBook = () => {
    const vName = selectedVehicle?.name ?? "Not selected";
    const mode = withDriver ? "With Driver" : "Self-Drive";
    const msg = encodeURIComponent(
      `Hi, I'd like to book a vehicle via TripWeave:\n\n🚗 Vehicle: ${vName}\n📅 Pickup: ${pickupDate || "TBD"}\n📅 Return: ${returnDate || "TBD"}\n🗺️ Destination: ${destination || "TBD"}\n🧑‍✈️ Mode: ${mode}\n\nPlease confirm availability.`
    );
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Hero */}
      <section className="relative overflow-hidden py-20 bg-[hsl(var(--forest))]">
        <div className="absolute inset-0 opacity-10 bg-[url('/placeholder.svg')] bg-cover" />
        <div className="relative container mx-auto px-4 text-center">
          <Badge className="mb-4 bg-accent/20 text-accent border-accent/30">
            Northeast India Specialists
          </Badge>
          <h1 className="text-4xl md:text-5xl font-bold text-[hsl(var(--forest-foreground))] mb-4">
            Transport & Rentals
          </h1>
          <p className="text-lg text-[hsl(var(--forest-foreground))]/80 max-w-2xl mx-auto mb-6">
            Curated vehicles for every terrain — from Guwahati gateway pickups to
            high-altitude passes. No hidden fees, unlimited kilometres.
          </p>

          {/* Self-Drive / With Driver toggle */}
          <div className="inline-flex items-center gap-3 bg-background/10 backdrop-blur rounded-full px-6 py-3">
            <span className={`text-sm font-medium ${!withDriver ? "text-[hsl(var(--forest-foreground))]" : "text-[hsl(var(--forest-foreground))]/60"}`}>
              Self-Drive
            </span>
            <Switch checked={withDriver} onCheckedChange={setWithDriver} />
            <span className={`text-sm font-medium ${withDriver ? "text-[hsl(var(--forest-foreground))]" : "text-[hsl(var(--forest-foreground))]/60"}`}>
              With Driver
            </span>
          </div>
        </div>
      </section>

      {/* Gateway Pickup Banner */}
      <section className="bg-[hsl(var(--river))]/10 border-b border-[hsl(var(--river))]/20">
        <div className="container mx-auto px-4 py-4 flex flex-col sm:flex-row items-center gap-3">
          <MapPin className="h-5 w-5 text-[hsl(var(--river))]" />
          <p className="text-sm text-foreground">
            <span className="font-semibold">Default Pickup:</span>{" "}
            Guwahati (LGBI Airport / Railway Station) — the gateway to Northeast India.
            Custom pickup locations available on request.
          </p>
        </div>
      </section>

      {/* Vehicle Cards */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-8 text-center">
            {withDriver ? "Chauffeur-Driven Fleet" : "Self-Drive Fleet"}
          </h2>

          <div className="grid md:grid-cols-3 gap-8">
            {VEHICLES.map((v) => (
              <Card
                key={v.id}
                className={`overflow-hidden transition-all hover:shadow-lg cursor-pointer group ${
                  selectedVehicle?.id === v.id
                    ? "ring-2 ring-[hsl(var(--forest))]"
                    : ""
                }`}
                onClick={() => setSelectedVehicle(v)}
              >
                {/* Image */}
                <div className="relative h-48 bg-muted flex items-center justify-center overflow-hidden">
                  <Car className="h-20 w-20 text-muted-foreground/30 group-hover:scale-110 transition-transform" />
                  <Badge className="absolute top-3 left-3 bg-[hsl(var(--earth))] text-[hsl(var(--earth-foreground))]">
                    {v.category}
                  </Badge>
                  {withDriver && (
                    <Badge className="absolute top-3 right-3 bg-[hsl(var(--river))] text-[hsl(var(--river-foreground))]">
                      <Users className="h-3 w-3 mr-1" /> Driver Included
                    </Badge>
                  )}
                </div>

                <CardHeader className="pb-2">
                  <CardTitle className="text-xl flex items-center justify-between">
                    {v.name}
                    <span className="text-lg font-bold text-[hsl(var(--forest))]">
                      ₹{withDriver ? v.pricePerDay + 800 : v.pricePerDay}
                      <span className="text-xs font-normal text-muted-foreground">/day</span>
                    </span>
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">{v.tagline}</p>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Features */}
                  <div className="flex gap-4">
                    {v.features.map((f, i) => (
                      <div key={i} className="flex flex-col items-center gap-1 text-center flex-1">
                        <div className="w-10 h-10 rounded-full bg-[hsl(var(--forest))]/10 flex items-center justify-center">
                          <f.icon className="h-5 w-5 text-[hsl(var(--forest))]" />
                        </div>
                        <span className="text-xs text-muted-foreground">{f.label}</span>
                      </div>
                    ))}
                  </div>

                  {/* Specs row */}
                  <div className="flex justify-between text-xs text-muted-foreground border-t pt-3">
                    <span>{v.seats} Seats</span>
                    <span>{v.transmission}</span>
                    <span>{v.fuelType}</span>
                  </div>

                  {/* Badges */}
                  <div className="flex flex-wrap gap-2">
                    {v.badges.map((b, i) => (
                      <Badge key={i} variant="outline" className="text-xs border-accent/40 text-accent">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        {b}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Taxi Union Alert + Destination Input */}
      <section className="py-12 bg-muted/30">
        <div className="container mx-auto px-4 max-w-2xl space-y-6">
          <h3 className="text-xl font-bold text-center">Where are you headed?</h3>

          <div className="space-y-2">
            <Label htmlFor="dest">Destination</Label>
            <Input
              id="dest"
              placeholder="e.g. Shillong, Meghalaya"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            />
          </div>

          {showTaxiAlert && (
            <div className="flex items-start gap-3 p-4 rounded-lg bg-[hsl(var(--permit-alert))]/15 border border-[hsl(var(--permit-alert))]/30">
              <AlertTriangle className="h-5 w-5 text-[hsl(var(--permit-alert))] mt-0.5 shrink-0" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[hsl(var(--permit-foreground))]">
                  Taxi Union Advisory
                </p>
                <p className="text-sm text-muted-foreground">
                  Local taxi unions in <strong>{destination}</strong> require visitors
                  to hire local taxis for specific sightseeing routes. This supports
                  regional communities and is often mandatory. We'll coordinate
                  seamless handovers with local operators.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Booking CTA */}
      <section className="py-16">
        <div className="container mx-auto px-4 max-w-lg">
          <Card className="border-[hsl(var(--forest))]/20">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">Check Availability</CardTitle>
              <p className="text-sm text-muted-foreground">
                Fill in dates and we'll confirm your ride instantly via WhatsApp.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Vehicle selector */}
              <div className="space-y-2">
                <Label>Vehicle</Label>
                <Select
                  value={selectedVehicle?.id ?? ""}
                  onValueChange={(val) =>
                    setSelectedVehicle(VEHICLES.find((v) => v.id === val) ?? null)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a vehicle" />
                  </SelectTrigger>
                  <SelectContent>
                    {VEHICLES.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name} — ₹{withDriver ? v.pricePerDay + 800 : v.pricePerDay}/day
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="pickup-date">Pickup Date</Label>
                  <Input
                    id="pickup-date"
                    type="date"
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="return-date">Return Date</Label>
                  <Input
                    id="return-date"
                    type="date"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Mode</Label>
                <div className="flex items-center gap-3 text-sm">
                  <span className={!withDriver ? "font-semibold" : "text-muted-foreground"}>Self-Drive</span>
                  <Switch checked={withDriver} onCheckedChange={setWithDriver} />
                  <span className={withDriver ? "font-semibold" : "text-muted-foreground"}>With Driver</span>
                </div>
              </div>

              <Button
                className="w-full bg-[hsl(142,71%,38%)] hover:bg-[hsl(142,71%,32%)] text-[hsl(var(--forest-foreground))] text-lg py-6"
                onClick={handleWhatsAppBook}
              >
                <MessageCircle className="h-5 w-5 mr-2" />
                Book via WhatsApp
              </Button>

              <p className="text-xs text-center text-muted-foreground">
                Our team typically responds within 15 minutes during business hours.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Trust / info strip */}
      <section className="py-12 bg-[hsl(var(--forest))]">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              { icon: Shield, label: "Fully Insured", sub: "Comprehensive coverage" },
              { icon: Star, label: "4.8 ★ Rated", sub: "500+ happy travelers" },
              { icon: Phone, label: "24/7 Support", sub: "On-road assistance" },
              { icon: MapPin, label: "Guwahati Pickup", sub: "Airport & railway" },
            ].map((item, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-full bg-[hsl(var(--forest-foreground))]/10 flex items-center justify-center">
                  <item.icon className="h-6 w-6 text-[hsl(var(--forest-foreground))]" />
                </div>
                <p className="text-sm font-semibold text-[hsl(var(--forest-foreground))]">{item.label}</p>
                <p className="text-xs text-[hsl(var(--forest-foreground))]/60">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default TransportRentals;
