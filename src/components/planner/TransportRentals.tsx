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
  Star,
  MapPin,
  AlertTriangle,
  MessageCircle,
  Phone,
  FileDown,
  Loader2,
  Bike,
  Search,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { exportRentalVoucherPdf } from "@/utils/exportUtils";
import UnionHelper from "./UnionHelper";
import RentalAgencyCard from "./RentalAgencyCard";
import { RENTAL_AGENCIES } from "./rental-data";

const TAXI_UNION_STATES = ["meghalaya", "arunachal pradesh", "arunachal"];
const WHATSAPP_NUMBER = "919876543210";

type CategoryFilter = "all" | "car" | "bike" | "both";

const TransportRentals = () => {
  const [withDriver, setWithDriver] = useState(false);
  const [destination, setDestination] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastBooking, setLastBooking] = useState<{ bookingId: string } | null>(null);
  const [selectedAgency, setSelectedAgency] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const showTaxiAlert =
    destination.length > 0 &&
    TAXI_UNION_STATES.some((s) => destination.toLowerCase().includes(s));

  const driveMode = withDriver ? "with-driver" : "self-drive";

  const filteredAgencies = RENTAL_AGENCIES.filter((a) => {
    const matchesCategory = categoryFilter === "all" || a.category === categoryFilter || a.category === "both";
    const matchesDrive = a.driveType === "both" || a.driveType === driveMode;
    const matchesSearch =
      searchQuery === "" ||
      a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesDrive && matchesSearch;
  });

  const handleWhatsAppBook = async () => {
    const agency = RENTAL_AGENCIES.find((a) => a.id === selectedAgency);
    const agencyName = agency?.name ?? "Not selected";
    const mode = withDriver ? "with-driver" : "self-drive";

    setIsSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from("rental_leads" as any)
        .insert({
          user_id: user?.id ?? null,
          vehicle_name: agencyName,
          vehicle_id: selectedAgency || "unknown",
          pickup_date: pickupDate || null,
          return_date: returnDate || null,
          destination: destination || null,
          drive_mode: mode,
          price_per_day: 0,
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

      const msg = encodeURIComponent(
        `Hi, I'd like to book a vehicle via TripWeave:\n\n🆔 Booking: ${bookingId}\n🏢 Agency: ${agencyName}\n📅 Pickup: ${pickupDate || "TBD"}\n📅 Return: ${returnDate || "TBD"}\n🗺️ Destination: ${destination || "TBD"}\n🧑‍✈️ Mode: ${mode === "with-driver" ? "With Driver" : "Self-Drive"}\n\nPlease confirm availability.`
      );
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, "_blank");
    } catch (err) {
      console.error("Failed to save lead:", err);
      toast({ title: "Something went wrong", description: "We still opened WhatsApp for you.", variant: "destructive" });
      const msg = encodeURIComponent(`Hi, I'd like to book via TripWeave from ${agencyName}.`);
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, "_blank");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadVoucher = () => {
    if (!lastBooking) return;
    const agency = RENTAL_AGENCIES.find((a) => a.id === selectedAgency);
    exportRentalVoucherPdf({
      bookingId: lastBooking.bookingId,
      vehicleName: agency?.name ?? "N/A",
      pickupDate,
      returnDate,
      destination,
      driveMode: withDriver ? "with-driver" : "self-drive",
      pricePerDay: 0,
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
          <span className="font-semibold">Pickup City:</span>{" "}
          Guwahati — the gateway to Northeast India. All listed agencies are based here.
        </p>
      </div>

      {/* Filter & Search */}
      <div className="space-y-4">
        <h3 className="text-xl font-bold text-center">
          {withDriver ? "Chauffeur / With-Driver Agencies" : "Self-Drive Rental Agencies"} in Guwahati
        </h3>
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-center">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search agencies..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            {(["all", "car", "bike", "both"] as const).map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={categoryFilter === cat ? "default" : "outline"}
                onClick={() => setCategoryFilter(cat)}
                className="text-xs"
              >
                {cat === "all" && "All"}
                {cat === "car" && <><Car className="h-3 w-3 mr-1" /> Cars</>}
                {cat === "bike" && <><Bike className="h-3 w-3 mr-1" /> Bikes</>}
                {cat === "both" && "Cars & Bikes"}
              </Button>
            ))}
          </div>
        </div>
        <p className="text-xs text-center text-muted-foreground">
          Showing {filteredAgencies.length} of {RENTAL_AGENCIES.length} verified rental partners
        </p>
      </div>

      {/* Agency Cards Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAgencies.map((agency) => (
          <RentalAgencyCard key={agency.id} agency={agency} />
        ))}
      </div>

      {filteredAgencies.length === 0 && (
        <p className="text-center text-muted-foreground py-8">No agencies match your filter.</p>
      )}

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

      {/* Union Helper */}
      <UnionHelper destination={destination} />

      {/* Booking CTA */}
      <Card className="max-w-lg mx-auto border-[hsl(var(--forest))]/20">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Book via TripWeave</CardTitle>
          <p className="text-sm text-muted-foreground">Select an agency, fill in dates, and we'll help you connect.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Rental Agency</Label>
            <Select value={selectedAgency} onValueChange={setSelectedAgency}>
              <SelectTrigger>
                <SelectValue placeholder="Select an agency" />
              </SelectTrigger>
              <SelectContent>
                {RENTAL_AGENCIES.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name} — ⭐ {a.rating}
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
            <Button variant="outline" className="w-full" onClick={handleDownloadVoucher}>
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
          { icon: Shield, label: "Verified Partners", sub: "All agencies vetted" },
          { icon: Star, label: "4.8+ Avg Rating", sub: "Across 4000+ reviews" },
          { icon: Phone, label: "Direct Contact", sub: "Call agencies directly" },
          { icon: MapPin, label: "Guwahati Based", sub: "Airport & railway pickup" },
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
