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
  UserCheck,
  CarFront,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { exportRentalVoucherPdf } from "@/utils/exportUtils";
import UnionHelper from "./UnionHelper";
import RentalAgencyCard from "./RentalAgencyCard";
import { RENTAL_AGENCIES, NE_STATES, type NEState } from "./rental-data";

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
  const [stateFilter, setStateFilter] = useState<NEState | "all">("all");

  const showTaxiAlert =
    destination.length > 0 &&
    TAXI_UNION_STATES.some((s) => destination.toLowerCase().includes(s));

  const driveMode = withDriver ? "with-driver" : "self-drive";

  const filteredAgencies = RENTAL_AGENCIES.filter((a) => {
    const matchesCategory = categoryFilter === "all" || a.category === categoryFilter || a.category === "both";
    const matchesDrive = a.driveType === "both" || a.driveType === driveMode;
    const matchesState = stateFilter === "all" || a.state === stateFilter;
    const matchesSearch =
      searchQuery === "" ||
      a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesDrive && matchesState && matchesSearch;
  });

  const handleWhatsAppBook = async () => {
    const agency = RENTAL_AGENCIES.find((a) => a.id === selectedAgency);
    const agencyName = agency?.name ?? "Not selected";
    const mode = withDriver ? "with-driver" : "self-drive";

    setIsSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      // Enquiries are only logged for signed-in users (spam protection);
      // guests go straight to WhatsApp.
      if (!user) {
        const guestMsg = encodeURIComponent(
          `Hi, I'd like to book a vehicle via TripWeave:\n\nAgency: ${agencyName}\nPickup: ${pickupDate || "TBD"}\nReturn: ${returnDate || "TBD"}\nDestination: ${destination || "TBD"}\nMode: ${mode === "with-driver" ? "With Driver" : "Self-Drive"}\n\nPlease confirm availability.`
        );
        window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${guestMsg}`, "_blank");
        return;
      }

      const { data, error } = await supabase
        .from("rental_leads" as any)
        .insert({
          user_id: user.id,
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

  const handleDownloadVoucher = async () => {
    if (!lastBooking) return;
    const agency = RENTAL_AGENCIES.find((a) => a.id === selectedAgency);
    try {
      await exportRentalVoucherPdf({
        bookingId: lastBooking.bookingId,
        vehicleName: agency?.name ?? "N/A",
        pickupDate,
        returnDate,
        destination,
        driveMode: withDriver ? "with-driver" : "self-drive",
        pricePerDay: 0,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Voucher PDF failed:", err);
      toast({ title: "Could not create the voucher", description: "Please check your connection and try again.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top bar: Drive mode toggle + Pickup banner */}
      <div className="flex flex-col md:flex-row items-center gap-4 p-4 rounded-xl bg-muted/50 border border-border/40">
        {/* Drive mode toggle */}
        <div className="flex items-center gap-3 bg-background rounded-full px-5 py-2.5 shadow-sm border border-border/50">
          <CarFront className={`h-4 w-4 ${!withDriver ? "text-[hsl(var(--forest))]" : "text-muted-foreground"}`} />
          <span className={`text-sm font-medium ${!withDriver ? "text-foreground" : "text-muted-foreground"}`}>
            Self-Drive
          </span>
          <Switch checked={withDriver} onCheckedChange={setWithDriver} />
          <span className={`text-sm font-medium ${withDriver ? "text-foreground" : "text-muted-foreground"}`}>
            With Driver
          </span>
          <UserCheck className={`h-4 w-4 ${withDriver ? "text-[hsl(var(--river))]" : "text-muted-foreground"}`} />
        </div>

        {/* Pickup info */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 text-[hsl(var(--river))] shrink-0" />
          <span>
            <span className="font-semibold text-foreground">Pickup:</span> Guwahati (Airport / Railway)
          </span>
        </div>
      </div>

      {/* Search + Filters + Count — compact toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3">
          {/* Row 1: Search + State dropdown */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search agencies..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={stateFilter} onValueChange={(v) => setStateFilter(v as NEState | "all")}>
              <SelectTrigger className="w-full sm:w-52">
                <MapPin className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                <SelectValue placeholder="All States" />
              </SelectTrigger>
              <SelectContent>
                {NE_STATES.map((s) => {
                  const count = RENTAL_AGENCIES.filter((a) => s.value === "all" || a.state === s.value).length;
                  return (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label} ({count})
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          {/* Row 2: Vehicle category pills */}
          <div className="flex gap-1.5 flex-wrap">
            {(["all", "car", "bike", "both"] as const).map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={categoryFilter === cat ? "default" : "outline"}
                onClick={() => setCategoryFilter(cat)}
                className="text-xs h-9"
              >
                {cat === "all" && "All"}
                {cat === "car" && <><Car className="h-3.5 w-3.5 mr-1" /> Cars</>}
                {cat === "bike" && <><Bike className="h-3.5 w-3.5 mr-1" /> Bikes</>}
                {cat === "both" && "Cars & Bikes"}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">
            {withDriver ? "With-Driver Agencies" : "Self-Drive Agencies"}
            {stateFilter !== "all" && (
              <span className="text-sm font-normal text-muted-foreground ml-2">
                in {NE_STATES.find((s) => s.value === stateFilter)?.label}
              </span>
            )}
          </h3>
          <Badge variant="secondary" className="text-xs">
            {filteredAgencies.length} results
          </Badge>
        </div>
      </div>

      {/* Agency Cards Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAgencies.map((agency) => (
          <RentalAgencyCard key={agency.id} agency={agency} />
        ))}
      </div>

      {filteredAgencies.length === 0 && (
        <div className="text-center py-12 space-y-2">
          <Car className="h-10 w-10 mx-auto text-muted-foreground/40" />
          <p className="text-muted-foreground font-medium">No agencies match your filter</p>
          <p className="text-xs text-muted-foreground">Try changing the drive mode or vehicle category</p>
        </div>
      )}

      {/* Booking & Planning Section — single card with clean sections */}
      <Card className="border-[hsl(var(--forest))]/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[hsl(var(--earth))]" />
            Book via TripWeave
          </CardTitle>
          <p className="text-xs text-muted-foreground">Fill in your trip details and we'll connect you with the agency.</p>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            {/* Left column: Trip details */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="transport-dest" className="text-xs font-medium">Destination</Label>
                <Input
                  id="transport-dest"
                  placeholder="e.g. Shillong, Meghalaya"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                />
              </div>
              {showTaxiAlert && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[hsl(var(--permit-alert))]/15 border border-[hsl(var(--permit-alert))]/30">
                  <AlertTriangle className="h-4 w-4 text-[hsl(var(--permit-alert))] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[hsl(var(--permit-foreground))]">Taxi Union Advisory</p>
                    <p className="text-[11px] text-muted-foreground">
                      Local unions in <strong>{destination}</strong> require hiring local taxis for sightseeing routes.
                    </p>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="transport-pickup" className="text-xs font-medium">Pickup Date</Label>
                  <Input id="transport-pickup" type="date" value={pickupDate} onChange={(e) => setPickupDate(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="transport-return" className="text-xs font-medium">Return Date</Label>
                  <Input id="transport-return" type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
                </div>
              </div>
              <div className="flex items-center gap-3 text-sm p-2.5 rounded-lg bg-muted/50">
                <Label className="text-xs text-muted-foreground">Mode:</Label>
                <span className={`text-xs ${!withDriver ? "font-semibold text-foreground" : "text-muted-foreground"}`}>Self-Drive</span>
                <Switch checked={withDriver} onCheckedChange={setWithDriver} className="scale-90" />
                <span className={`text-xs ${withDriver ? "font-semibold text-foreground" : "text-muted-foreground"}`}>With Driver</span>
              </div>
            </div>

            {/* Right column: Agency select + CTA */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-medium">Rental Agency</Label>
                <Select value={selectedAgency} onValueChange={setSelectedAgency}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an agency" />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredAgencies.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name} — ⭐ {a.rating}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                className="w-full bg-[hsl(142,71%,38%)] hover:bg-[hsl(142,71%,32%)] text-[hsl(var(--forest-foreground))] text-base py-5"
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
                  Download Voucher ({lastBooking.bookingId})
                </Button>
              )}
              <p className="text-[10px] text-center text-muted-foreground">
                Our team typically responds within 15 minutes during business hours.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Union Helper — rate cards & handover info (separate section) */}
      {destination && <UnionHelper destination={destination} />}

      {/* Trust strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-5 rounded-xl bg-[hsl(var(--forest))]">
        {[
          { icon: Shield, label: "Verified Partners", sub: "All agencies vetted" },
          { icon: Star, label: "4.8+ Avg Rating", sub: "Across 4000+ reviews" },
          { icon: Phone, label: "Direct Contact", sub: "Call agencies directly" },
          { icon: MapPin, label: "Guwahati Based", sub: "Airport & railway pickup" },
        ].map((item, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5 text-center">
            <div className="w-9 h-9 rounded-full bg-[hsl(var(--forest-foreground))]/10 flex items-center justify-center">
              <item.icon className="h-4 w-4 text-[hsl(var(--forest-foreground))]" />
            </div>
            <p className="text-xs font-semibold text-[hsl(var(--forest-foreground))]">{item.label}</p>
            <p className="text-[10px] text-[hsl(var(--forest-foreground))]/60">{item.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TransportRentals;
