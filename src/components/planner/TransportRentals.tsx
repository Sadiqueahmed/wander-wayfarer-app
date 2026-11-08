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
  MapPin,
  AlertTriangle,
  MessageCircle,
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
import { useRentals } from "@/hooks/useStays";
import { filterRentals, toWhatsAppNumber, type VehicleFilter } from "@/lib/listings/rentals";
import { NE_STATES } from "@/types/stay";

const TAXI_UNION_STATES = ["meghalaya", "arunachal pradesh", "arunachal"];

const TransportRentals = () => {
  const { rentals, isLoading, error } = useRentals();
  const [withDriver, setWithDriver] = useState(false);
  const [destination, setDestination] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastBooking, setLastBooking] = useState<{ bookingId: string } | null>(null);
  const [selectedAgency, setSelectedAgency] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<VehicleFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<string>("all");

  const showTaxiAlert =
    destination.length > 0 &&
    TAXI_UNION_STATES.some((s) => destination.toLowerCase().includes(s));

  const filteredAgencies = filterRentals(rentals, {
    vehicle: categoryFilter,
    withDriver,
    state: stateFilter,
    query: searchQuery,
  });

  const chosenAgency = rentals.find((a) => a.id === selectedAgency);
  const agencyWhatsApp = chosenAgency ? toWhatsAppNumber(chosenAgency.phone) : null;

  // The enquiry goes straight to the agency's own number (zero commission, no middleman).
  const handleWhatsAppEnquiry = async () => {
    if (!chosenAgency || !agencyWhatsApp) return;
    const mode = withDriver ? "with-driver" : "self-drive";
    const details =
      `Pickup: ${pickupDate || "TBD"}\nReturn: ${returnDate || "TBD"}\nDestination: ${destination || "TBD"}\n` +
      `Mode: ${mode === "with-driver" ? "With Driver" : "Self-Drive"}\n\nIs a vehicle available?`;
    const openWhatsApp = (text: string) =>
      window.open(`https://wa.me/${agencyWhatsApp}?text=${encodeURIComponent(text)}`, "_blank");

    setIsSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      // Enquiries are only logged for signed-in users (spam protection);
      // guests go straight to WhatsApp.
      if (!user) {
        openWhatsApp(`Hi ${chosenAgency.name}, I found you on TripWeave and would like to rent a vehicle.\n\n${details}`);
        return;
      }

      const { data, error } = await supabase
        .from("rental_leads" as any)
        .insert({
          user_id: user.id,
          vehicle_name: chosenAgency.name,
          vehicle_id: chosenAgency.id,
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
        title: "Enquiry saved",
        description: `Your reference is ${bookingId}. Opening WhatsApp so you can message ${chosenAgency.name}.`,
      });

      openWhatsApp(`Hi ${chosenAgency.name}, I found you on TripWeave and would like to rent a vehicle.\n\nReference: ${bookingId}\n${details}`);
    } catch (err) {
      console.error("Failed to save lead:", err);
      toast({ title: "Couldn't save your enquiry", description: "We still opened WhatsApp for you.", variant: "destructive" });
      openWhatsApp(`Hi ${chosenAgency.name}, I found you on TripWeave and would like to rent a vehicle.\n\n${details}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadVoucher = async () => {
    if (!lastBooking) return;
    try {
      await exportRentalVoucherPdf({
        bookingId: lastBooking.bookingId,
        vehicleName: chosenAgency?.name ?? "N/A",
        pickupDate,
        returnDate,
        destination,
        driveMode: withDriver ? "with-driver" : "self-drive",
        pricePerDay: 0,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Voucher PDF failed:", err);
      toast({ title: "Could not create the PDF", description: "Please check your connection and try again.", variant: "destructive" });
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
            <Select value={stateFilter} onValueChange={setStateFilter}>
              <SelectTrigger className="w-full sm:w-52">
                <MapPin className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                <SelectValue placeholder="All States" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All states ({rentals.length})</SelectItem>
                {NE_STATES.map((s) => {
                  const count = rentals.filter((a) => a.state === s).length;
                  return count ? (
                    <SelectItem key={s} value={s}>
                      {s} ({count})
                    </SelectItem>
                  ) : null;
                })}
              </SelectContent>
            </Select>
          </div>
          {/* Row 2: Vehicle category pills */}
          <div className="flex gap-1.5 flex-wrap">
            {(["all", "car", "bike"] as const).map((cat) => (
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
              </Button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-foreground">
            {withDriver ? "With-Driver Agencies" : "Self-Drive Agencies"}
            {stateFilter !== "all" && (
              <span className="text-sm font-normal text-muted-foreground ml-2">
                in {stateFilter}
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

      {isLoading && (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading agencies" />
        </div>
      )}

      {error && !isLoading && (
        <div className="text-center py-12 space-y-2">
          <AlertTriangle className="h-10 w-10 mx-auto text-muted-foreground" />
          <p className="text-muted-foreground font-medium">Couldn't load the rental agencies</p>
          <p className="text-xs text-muted-foreground">Check your connection and try again.</p>
        </div>
      )}

      {!isLoading && !error && filteredAgencies.length === 0 && (
        <div className="text-center py-12 space-y-2">
          <Car className="h-10 w-10 mx-auto text-muted-foreground" />
          <p className="text-muted-foreground font-medium">No agencies match your filter</p>
          <p className="text-xs text-muted-foreground">Try changing the drive mode or vehicle category</p>
        </div>
      )}

      {/* Booking & Planning Section — single card with clean sections */}
      <Card className="border-[hsl(var(--forest))]/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[hsl(var(--earth))]" />
            Enquire with an agency
          </CardTitle>
          <p className="text-xs text-muted-foreground">Add your trip details and message the agency directly on WhatsApp.</p>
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
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                className="w-full bg-[hsl(142,71%,38%)] hover:bg-[hsl(142,71%,32%)] text-[hsl(var(--forest-foreground))] text-base py-5"
                onClick={handleWhatsAppEnquiry}
                disabled={isSubmitting || !agencyWhatsApp}
              >
                {isSubmitting ? (
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                ) : (
                  <MessageCircle className="h-5 w-5 mr-2" />
                )}
                {isSubmitting ? "Saving..." : "Message on WhatsApp"}
              </Button>
              {lastBooking && (
                <Button variant="outline" className="w-full" onClick={handleDownloadVoucher}>
                  <FileDown className="h-4 w-4 mr-2" />
                  Download enquiry summary ({lastBooking.bookingId})
                </Button>
              )}
              <p className="text-[10px] text-center text-muted-foreground">
                {!chosenAgency
                  ? "Pick an agency to message them."
                  : agencyWhatsApp
                  ? "You'll chat with the agency directly. TripWeave takes no commission."
                  : "This agency has no WhatsApp number listed. Call them from their card instead."}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Union Helper — rate cards & handover info (separate section) */}
      {destination && <UnionHelper destination={destination} />}

    </div>
  );
};

export default TransportRentals;
