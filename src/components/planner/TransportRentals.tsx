import { useState } from "react";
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
  Car,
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
  Phone,
  FileDown,
  Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { exportRentalVoucherPdf } from "@/utils/exportUtils";
import UnionHelper from "./UnionHelper";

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

const TAXI_UNION_STATES = ["meghalaya", "arunachal pradesh", "arunachal"];
const WHATSAPP_NUMBER = "919876543210";

const TransportRentals = () => {
  const [withDriver, setWithDriver] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [destination, setDestination] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastBooking, setLastBooking] = useState<{ bookingId: string } | null>(null);

  const showTaxiAlert =
    destination.length > 0 &&
    TAXI_UNION_STATES.some((s) => destination.toLowerCase().includes(s));

  const handleWhatsAppBook = async () => {
    const vName = selectedVehicle?.name ?? "Not selected";
    const mode = withDriver ? "with-driver" : "self-drive";
    const pricePerDay = selectedVehicle
      ? withDriver ? selectedVehicle.pricePerDay + 800 : selectedVehicle.pricePerDay
      : 0;

    setIsSubmitting(true);
    try {
      // Get current user (optional — guests can also create leads)
      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from("rental_leads" as any)
        .insert({
          user_id: user?.id ?? null,
          vehicle_name: vName,
          vehicle_id: selectedVehicle?.id ?? "unknown",
          pickup_date: pickupDate || null,
          return_date: returnDate || null,
          destination: destination || null,
          drive_mode: mode,
          price_per_day: pricePerDay,
        } as any)
        .select()
        .single();

      if (error) throw error;

      const bookingId = (data as any).booking_id as string;
      setLastBooking({ bookingId });

      toast({
        title: "Booking lead saved!",
        description: `Your booking ID is ${bookingId}. Redirecting to WhatsApp...`,
      });

      // Open WhatsApp with booking ID
      const msg = encodeURIComponent(
        `Hi, I'd like to book a vehicle via TripWeave:\n\n🆔 Booking: ${bookingId}\n🚗 Vehicle: ${vName}\n📅 Pickup: ${pickupDate || "TBD"}\n📅 Return: ${returnDate || "TBD"}\n🗺️ Destination: ${destination || "TBD"}\n🧑‍✈️ Mode: ${mode === "with-driver" ? "With Driver" : "Self-Drive"}\n💰 ₹${pricePerDay}/day\n\nPlease confirm availability.`
      );
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, "_blank");
    } catch (err) {
      console.error("Failed to save lead:", err);
      toast({ title: "Something went wrong", description: "We still opened WhatsApp for you.", variant: "destructive" });
      // Fallback: still open WhatsApp
      const msg = encodeURIComponent(`Hi, I'd like to book ${vName} via TripWeave.`);
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, "_blank");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadVoucher = () => {
    if (!lastBooking || !selectedVehicle) return;
    exportRentalVoucherPdf({
      bookingId: lastBooking.bookingId,
      vehicleName: selectedVehicle.name,
      pickupDate,
      returnDate,
      destination,
      driveMode: withDriver ? "with-driver" : "self-drive",
      pricePerDay: withDriver ? selectedVehicle.pricePerDay + 800 : selectedVehicle.pricePerDay,
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-8">
      {/* Self-Drive / With Driver toggle */}
      <div className="flex items-center justify-center gap-3 bg-muted rounded-full px-6 py-3 w-fit mx-auto">
        <span className={`text-sm font-medium ${!withDriver ? "text-foreground" : "text-muted-foreground"}`}>
          Self-Drive
        </span>
        <Switch checked={withDriver} onCheckedChange={setWithDriver} />
        <span className={`text-sm font-medium ${withDriver ? "text-foreground" : "text-muted-foreground"}`}>
          With Driver
        </span>
      </div>

      {/* Gateway Pickup Banner */}
      <div className="flex flex-col sm:flex-row items-center gap-3 p-4 rounded-lg bg-[hsl(var(--river))]/10 border border-[hsl(var(--river))]/20">
        <MapPin className="h-5 w-5 text-[hsl(var(--river))] shrink-0" />
        <p className="text-sm text-foreground">
          <span className="font-semibold">Default Pickup:</span>{" "}
          Guwahati (LGBI Airport / Railway Station) — the gateway to Northeast India.
        </p>
      </div>

      {/* Vehicle Cards */}
      <div>
        <h3 className="text-xl font-bold mb-4 text-center">
          {withDriver ? "Chauffeur-Driven Fleet" : "Self-Drive Fleet"}
        </h3>
        <div className="grid md:grid-cols-3 gap-6">
          {VEHICLES.map((v) => (
            <Card
              key={v.id}
              className={`overflow-hidden transition-all hover:shadow-lg cursor-pointer group ${
                selectedVehicle?.id === v.id ? "ring-2 ring-[hsl(var(--forest))]" : ""
              }`}
              onClick={() => setSelectedVehicle(v)}
            >
              <div className="relative h-40 bg-muted flex items-center justify-center overflow-hidden">
                <Car className="h-16 w-16 text-muted-foreground/30 group-hover:scale-110 transition-transform" />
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
                <CardTitle className="text-lg flex items-center justify-between">
                  {v.name}
                  <span className="text-base font-bold text-[hsl(var(--forest))]">
                    ₹{withDriver ? v.pricePerDay + 800 : v.pricePerDay}
                    <span className="text-xs font-normal text-muted-foreground">/day</span>
                  </span>
                </CardTitle>
                <p className="text-sm text-muted-foreground">{v.tagline}</p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-4">
                  {v.features.map((f, i) => (
                    <div key={i} className="flex flex-col items-center gap-1 text-center flex-1">
                      <div className="w-9 h-9 rounded-full bg-[hsl(var(--forest))]/10 flex items-center justify-center">
                        <f.icon className="h-4 w-4 text-[hsl(var(--forest))]" />
                      </div>
                      <span className="text-xs text-muted-foreground">{f.label}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between text-xs text-muted-foreground border-t pt-2">
                  <span>{v.seats} Seats</span>
                  <span>{v.transmission}</span>
                  <span>{v.fuelType}</span>
                </div>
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

      {/* Destination + Taxi Union Alert */}
      <div className="max-w-2xl mx-auto space-y-4">
        <h3 className="text-lg font-bold text-center">Where are you headed?</h3>
        <div className="space-y-2">
          <Label htmlFor="transport-dest">Destination</Label>
          <Input
            id="transport-dest"
            placeholder="e.g. Shillong, Meghalaya"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
          />
        </div>
        {showTaxiAlert && (
          <div className="flex items-start gap-3 p-4 rounded-lg bg-[hsl(var(--permit-alert))]/15 border border-[hsl(var(--permit-alert))]/30">
            <AlertTriangle className="h-5 w-5 text-[hsl(var(--permit-alert))] mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[hsl(var(--permit-foreground))]">Taxi Union Advisory</p>
              <p className="text-sm text-muted-foreground">
                Local taxi unions in <strong>{destination}</strong> require visitors to hire local taxis for specific sightseeing routes.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Union Helper: Handover Alerts + Rate Card */}
      <UnionHelper destination={destination} />

      {/* Booking CTA */}
      <Card className="max-w-lg mx-auto border-[hsl(var(--forest))]/20">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Check Availability</CardTitle>
          <p className="text-sm text-muted-foreground">Fill in dates and we'll confirm via WhatsApp.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Vehicle</Label>
            <Select
              value={selectedVehicle?.id ?? ""}
              onValueChange={(val) => setSelectedVehicle(VEHICLES.find((v) => v.id === val) ?? null)}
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
              <Label htmlFor="transport-pickup">Pickup Date</Label>
              <Input id="transport-pickup" type="date" value={pickupDate} onChange={(e) => setPickupDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="transport-return">Return Date</Label>
              <Input id="transport-return" type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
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
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <Loader2 className="h-5 w-5 mr-2 animate-spin" />
            ) : (
              <MessageCircle className="h-5 w-5 mr-2" />
            )}
            {isSubmitting ? "Saving..." : "Book via WhatsApp"}
          </Button>
          {lastBooking && (
            <Button
              variant="outline"
              className="w-full"
              onClick={handleDownloadVoucher}
            >
              <FileDown className="h-4 w-4 mr-2" />
              Download Rental Voucher ({lastBooking.bookingId})
            </Button>
          )}
          <p className="text-xs text-center text-muted-foreground">
            Our team typically responds within 15 minutes during business hours.
          </p>
        </CardContent>
      </Card>

      {/* Trust strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-6 rounded-lg bg-[hsl(var(--forest))]">
        {[
          { icon: Shield, label: "Fully Insured", sub: "Comprehensive coverage" },
          { icon: Star, label: "4.8 ★ Rated", sub: "500+ happy travelers" },
          { icon: Phone, label: "24/7 Support", sub: "On-road assistance" },
          { icon: MapPin, label: "Guwahati Pickup", sub: "Airport & railway" },
        ].map((item, i) => (
          <div key={i} className="flex flex-col items-center gap-2 text-center">
            <div className="w-10 h-10 rounded-full bg-[hsl(var(--forest-foreground))]/10 flex items-center justify-center">
              <item.icon className="h-5 w-5 text-[hsl(var(--forest-foreground))]" />
            </div>
            <p className="text-xs font-semibold text-[hsl(var(--forest-foreground))]">{item.label}</p>
            <p className="text-xs text-[hsl(var(--forest-foreground))]/60">{item.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TransportRentals;
