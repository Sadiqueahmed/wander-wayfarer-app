/**
 * BookingHub — Integrated booking section for trains, buses, and hotels
 * with smart redirect links to IRCTC, RedBus, and OYO.
 */
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Train, Bus, Hotel, Plane, ExternalLink, Calendar, MapPin, Users, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { format } from "date-fns";

// Northeast India cities organized by state
const NORTHEAST_CITIES = [
  // Assam
  "Guwahati", "Jorhat", "Dibrugarh", "Tezpur", "Silchar", "Nagaon", "Tinsukia", "Bongaigaon", "Goalpara", "Majuli",
  // Meghalaya
  "Shillong", "Tura", "Cherrapunji", "Mawlynnong", "Dawki", "Nongpoh", "Jowai",
  // Nagaland
  "Dimapur", "Kohima", "Mokokchung", "Tuensang", "Mon", "Wokha", "Zunheboto",
  // Manipur
  "Imphal", "Churachandpur", "Thoubal", "Bishnupur", "Ukhrul", "Senapati", "Moirang",
  // Mizoram
  "Aizawl", "Lunglei", "Champhai", "Serchhip", "Kolasib", "Lawngtlai",
  // Tripura
  "Agartala", "Udaipur", "Dharmanagar", "Kailashahar", "Belonia", "Ambassa",
  // Arunachal Pradesh
  "Itanagar", "Tawang", "Ziro", "Pasighat", "Bomdila", "Along", "Tezu", "Naharlagun", "Dirang", "Roing",
  // Sikkim
  "Gangtok", "Pelling", "Namchi", "Ravangla", "Lachung", "Yuksom", "Mangan",
];

// Major connecting cities
const MAJOR_CITIES = [
  "Siliguri", "Kolkata", "Delhi", "Mumbai", "Bangalore", "Chennai", "Hyderabad", "Patna",
];

const POPULAR_CITIES = [...NORTHEAST_CITIES, ...MAJOR_CITIES];

const tabConfig = [
  {
    value: "flights",
    icon: Plane,
    label: "Flights",
    gradient: "from-sky-500/15 to-indigo-500/10",
    iconGradient: "from-sky-500 to-indigo-500",
    brandColor: "#eb5757",
    partner: "MakeMyTrip",
  },
  {
    value: "trains",
    icon: Train,
    label: "Trains",
    gradient: "from-primary/15 to-rose-500/10",
    iconGradient: "from-primary to-rose-500",
    brandColor: "#e23744",
    partner: "IRCTC",
  },
  {
    value: "buses",
    icon: Bus,
    label: "Buses",
    gradient: "from-violet-500/15 to-fuchsia-500/10",
    iconGradient: "from-violet-500 to-fuchsia-500",
    brandColor: "#d84e55",
    partner: "RedBus",
  },
  {
    value: "hotels",
    icon: Hotel,
    label: "Hotels",
    gradient: "from-accent/15 to-emerald-500/10",
    iconGradient: "from-accent to-emerald-500",
    brandColor: "#ee2e24",
    partner: "OYO",
  },
];

const BookingHub = () => {
  const [trainForm, setTrainForm] = useState({
    from: "",
    to: "",
    date: "",
    class: "SL",
  });

  const [busForm, setBusForm] = useState({
    from: "",
    to: "",
    date: "",
  });

  const [hotelForm, setHotelForm] = useState({
    city: "",
    checkIn: "",
    checkOut: "",
    guests: "2",
  });

  const [flightForm, setFlightForm] = useState({
    from: "",
    to: "",
    date: "",
    travelers: "1",
    tripType: "oneway",
  });

  const handleTrainSearch = () => {
    const dateFormatted = trainForm.date
      ? format(new Date(trainForm.date), "dd-MM-yyyy")
      : format(new Date(), "dd-MM-yyyy");
    const url = `https://www.irctc.co.in/nget/train-search?fromStation=${encodeURIComponent(trainForm.from)}&toStation=${encodeURIComponent(trainForm.to)}&journeyDate=${dateFormatted}&journeyClass=${trainForm.class}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleBusSearch = () => {
    const dateFormatted = busForm.date
      ? format(new Date(busForm.date), "dd-MMM-yyyy")
      : format(new Date(), "dd-MMM-yyyy");
    const url = `https://www.redbus.in/bus-tickets/${busForm.from.toLowerCase()}-to-${busForm.to.toLowerCase()}?fromCityName=${encodeURIComponent(busForm.from)}&toCityName=${encodeURIComponent(busForm.to)}&onward=${dateFormatted}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleHotelSearch = () => {
    const checkIn = hotelForm.checkIn || format(new Date(), "yyyy-MM-dd");
    const checkOut =
      hotelForm.checkOut ||
      format(new Date(Date.now() + 86400000), "yyyy-MM-dd");
    const url = `https://www.oyorooms.com/search/?location=${encodeURIComponent(hotelForm.city)}&checkin=${checkIn}&checkout=${checkOut}&guests=${hotelForm.guests}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleFlightSearch = () => {
    const dateFormatted = flightForm.date
      ? format(new Date(flightForm.date), "dd/MM/yyyy")
      : format(new Date(), "dd/MM/yyyy");
    const url = `https://www.makemytrip.com/flight/search?itinerary=${encodeURIComponent(flightForm.from)}-${encodeURIComponent(flightForm.to)}-${dateFormatted}&tripType=${flightForm.tripType === "roundtrip" ? "R" : "O"}&paxType=A-${flightForm.travelers}_C-0_I-0&cabinClass=E`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const today = format(new Date(), "yyyy-MM-dd");

  const fieldClass =
    "h-12 border-border/50 rounded-xl bg-muted/30 focus:bg-background transition-colors";

  return (
    <section className="py-28 md:py-36 relative overflow-hidden">
      {/* Ambient aurora */}
      <div className="absolute inset-0 aurora-bg opacity-30" />
      <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-gradient-to-br from-primary/[0.04] to-accent/[0.02] rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/3 w-[400px] h-[400px] bg-gradient-to-br from-violet-500/[0.03] to-rose-500/[0.02] rounded-full blur-3xl pointer-events-none" />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/20 bg-primary/[0.05] text-primary text-xs font-semibold tracking-[0.15em] uppercase mb-6"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Book Travel
          </motion.div>

          <h2 className="font-display text-4xl md:text-5xl lg:text-6xl text-foreground mb-5 leading-[1.05]">
            Book your <span className="text-gradient-warm">travel</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg leading-relaxed">
            Search and book flights, trains, buses, and hotels directly from our trusted
            partners — MakeMyTrip, IRCTC, RedBus, and OYO.
          </p>
        </motion.div>

        {/* Card */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="max-w-4xl mx-auto"
        >
          <div className="premium-card rounded-3xl overflow-hidden">
            <Tabs defaultValue="flights" className="w-full">
              {/* Tab triggers */}
              <TabsList className="w-full grid grid-cols-4 rounded-b-none h-auto bg-muted/30 border-b border-border/30 p-1.5 gap-1">
                {tabConfig.map((tab) => (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="gap-2 h-12 rounded-2xl text-sm font-medium transition-all duration-300 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-primary/90 data-[state=active]:text-primary-foreground data-[state=active]:shadow-glow data-[state=active]:border-0"
                  >
                    <tab.icon className="h-4 w-4" />
                    <span className="hidden sm:inline">{tab.label}</span>
                  </TabsTrigger>
                ))}
              </TabsList>

              {/* Flights Tab */}
              <TabsContent value="flights" className="p-6 md:p-8 mt-0">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-primary" /> From
                    </Label>
                    <Select
                      value={flightForm.from}
                      onValueChange={(v) => setFlightForm({ ...flightForm, from: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue placeholder="Select city" /></SelectTrigger>
                      <SelectContent className="max-h-60">
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>{city}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-accent" /> To
                    </Label>
                    <Select
                      value={flightForm.to}
                      onValueChange={(v) => setFlightForm({ ...flightForm, to: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue placeholder="Select city" /></SelectTrigger>
                      <SelectContent className="max-h-60">
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>{city}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <Calendar className="h-3 w-3 text-primary" /> Departure
                    </Label>
                    <Input
                      type="date"
                      min={today}
                      value={flightForm.date}
                      onChange={(e) => setFlightForm({ ...flightForm, date: e.target.value })}
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <Users className="h-3 w-3 text-primary" /> Travelers
                    </Label>
                    <Select
                      value={flightForm.travelers}
                      onValueChange={(v) => setFlightForm({ ...flightForm, travelers: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 Adult</SelectItem>
                        <SelectItem value="2">2 Adults</SelectItem>
                        <SelectItem value="3">3 Adults</SelectItem>
                        <SelectItem value="4">4 Adults</SelectItem>
                        <SelectItem value="5">5 Adults</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest">Trip Type</Label>
                    <Select
                      value={flightForm.tripType}
                      onValueChange={(v) => setFlightForm({ ...flightForm, tripType: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="oneway">One Way</SelectItem>
                        <SelectItem value="roundtrip">Round Trip</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  className="w-full h-13 mt-6 gap-2 rounded-2xl text-sm font-semibold bg-gradient-to-r from-primary via-primary to-primary/90 text-primary-foreground hover:shadow-glow-lg transition-all duration-400 btn-shimmer"
                  onClick={handleFlightSearch}
                  disabled={!flightForm.from || !flightForm.to}
                >
                  Search on MakeMyTrip
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-3">
                  You'll be redirected to MakeMyTrip to complete your booking
                </p>
              </TabsContent>

              {/* Trains Tab */}
              <TabsContent value="trains" className="p-6 md:p-8 mt-0">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-primary" /> From
                    </Label>
                    <Select
                      value={trainForm.from}
                      onValueChange={(v) => setTrainForm({ ...trainForm, from: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue placeholder="Select city" /></SelectTrigger>
                      <SelectContent className="max-h-60">
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>{city}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-accent" /> To
                    </Label>
                    <Select
                      value={trainForm.to}
                      onValueChange={(v) => setTrainForm({ ...trainForm, to: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue placeholder="Select city" /></SelectTrigger>
                      <SelectContent className="max-h-60">
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>{city}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <Calendar className="h-3 w-3 text-primary" /> Date
                    </Label>
                    <Input
                      type="date"
                      min={today}
                      value={trainForm.date}
                      onChange={(e) => setTrainForm({ ...trainForm, date: e.target.value })}
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest">Class</Label>
                    <Select
                      value={trainForm.class}
                      onValueChange={(v) => setTrainForm({ ...trainForm, class: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SL">Sleeper (SL)</SelectItem>
                        <SelectItem value="3A">AC 3 Tier (3A)</SelectItem>
                        <SelectItem value="2A">AC 2 Tier (2A)</SelectItem>
                        <SelectItem value="1A">AC First (1A)</SelectItem>
                        <SelectItem value="CC">Chair Car (CC)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  className="w-full h-13 mt-6 gap-2 rounded-2xl text-sm font-semibold bg-gradient-to-r from-primary via-primary to-primary/90 text-primary-foreground hover:shadow-glow-lg transition-all duration-400 btn-shimmer"
                  onClick={handleTrainSearch}
                  disabled={!trainForm.from || !trainForm.to}
                >
                  Search on IRCTC
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-3">
                  You'll be redirected to IRCTC to complete your booking
                </p>
              </TabsContent>

              {/* Buses Tab */}
              <TabsContent value="buses" className="p-6 md:p-8 mt-0">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-primary" /> From
                    </Label>
                    <Select
                      value={busForm.from}
                      onValueChange={(v) => setBusForm({ ...busForm, from: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue placeholder="Select city" /></SelectTrigger>
                      <SelectContent className="max-h-60">
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>{city}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-accent" /> To
                    </Label>
                    <Select
                      value={busForm.to}
                      onValueChange={(v) => setBusForm({ ...busForm, to: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue placeholder="Select city" /></SelectTrigger>
                      <SelectContent className="max-h-60">
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>{city}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <Calendar className="h-3 w-3 text-primary" /> Date
                    </Label>
                    <Input
                      type="date"
                      min={today}
                      value={busForm.date}
                      onChange={(e) => setBusForm({ ...busForm, date: e.target.value })}
                      className={fieldClass}
                    />
                  </div>
                </div>

                <Button
                  className="w-full h-13 mt-6 gap-2 rounded-2xl text-sm font-semibold bg-gradient-to-r from-primary via-primary to-primary/90 text-primary-foreground hover:shadow-glow-lg transition-all duration-400 btn-shimmer"
                  onClick={handleBusSearch}
                  disabled={!busForm.from || !busForm.to}
                >
                  Search on RedBus
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-3">
                  You'll be redirected to RedBus to complete your booking
                </p>
              </TabsContent>

              {/* Hotels Tab */}
              <TabsContent value="hotels" className="p-6 md:p-8 mt-0">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-primary" /> City
                    </Label>
                    <Select
                      value={hotelForm.city}
                      onValueChange={(v) => setHotelForm({ ...hotelForm, city: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue placeholder="Select city" /></SelectTrigger>
                      <SelectContent className="max-h-60">
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>{city}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <Calendar className="h-3 w-3 text-primary" /> Check-in
                    </Label>
                    <Input
                      type="date"
                      min={today}
                      value={hotelForm.checkIn}
                      onChange={(e) => setHotelForm({ ...hotelForm, checkIn: e.target.value })}
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <Calendar className="h-3 w-3 text-primary" /> Check-out
                    </Label>
                    <Input
                      type="date"
                      min={hotelForm.checkIn || today}
                      value={hotelForm.checkOut}
                      onChange={(e) => setHotelForm({ ...hotelForm, checkOut: e.target.value })}
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <Users className="h-3 w-3 text-primary" /> Guests
                    </Label>
                    <Select
                      value={hotelForm.guests}
                      onValueChange={(v) => setHotelForm({ ...hotelForm, guests: v })}
                    >
                      <SelectTrigger className={fieldClass}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 Guest</SelectItem>
                        <SelectItem value="2">2 Guests</SelectItem>
                        <SelectItem value="3">3 Guests</SelectItem>
                        <SelectItem value="4">4 Guests</SelectItem>
                        <SelectItem value="5">5+ Guests</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  className="w-full h-13 mt-6 gap-2 rounded-2xl text-sm font-semibold bg-gradient-to-r from-primary via-primary to-primary/90 text-primary-foreground hover:shadow-glow-lg transition-all duration-400 btn-shimmer"
                  onClick={handleHotelSearch}
                  disabled={!hotelForm.city}
                >
                  Search on OYO
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-3">
                  You'll be redirected to OYO to complete your booking
                </p>
              </TabsContent>
            </Tabs>
          </div>
        </motion.div>

        {/* Partner Logos */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="flex flex-wrap items-center justify-center gap-6 md:gap-10 mt-14"
        >
          {tabConfig.map((tab, index) => (
            <div key={tab.partner} className="flex items-center gap-3">
              {index > 0 && <div className="w-px h-8 bg-border/30 hidden sm:block mr-2" />}
              <div className="text-center group">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-muted/80 to-muted/40 mb-1.5 group-hover:scale-110 transition-transform duration-300">
                  <tab.icon className="h-5 w-5 text-muted-foreground/60" />
                </div>
                <div className="text-sm font-semibold text-foreground/50">{tab.partner}</div>
                <div className="text-[10px] text-muted-foreground/60 uppercase tracking-wider">{tab.label}</div>
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default BookingHub;
