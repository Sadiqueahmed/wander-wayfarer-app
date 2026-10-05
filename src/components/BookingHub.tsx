/**
 * BookingHub — Integrated booking section for trains, buses, and hotels
 * with smart redirect links to IRCTC, RedBus, and OYO.
 */
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Train, Bus, Hotel, Plane, ExternalLink, Calendar, MapPin, Users } from "lucide-react";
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
    // IRCTC deep link format
    const dateFormatted = trainForm.date
      ? format(new Date(trainForm.date), "dd-MM-yyyy")
      : format(new Date(), "dd-MM-yyyy");
    const url = `https://www.irctc.co.in/nget/train-search?fromStation=${encodeURIComponent(trainForm.from)}&toStation=${encodeURIComponent(trainForm.to)}&journeyDate=${dateFormatted}&journeyClass=${trainForm.class}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleBusSearch = () => {
    // RedBus deep link format
    const dateFormatted = busForm.date
      ? format(new Date(busForm.date), "dd-MMM-yyyy")
      : format(new Date(), "dd-MMM-yyyy");
    const url = `https://www.redbus.in/bus-tickets/${busForm.from.toLowerCase()}-to-${busForm.to.toLowerCase()}?fromCityName=${encodeURIComponent(busForm.from)}&toCityName=${encodeURIComponent(busForm.to)}&onward=${dateFormatted}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleHotelSearch = () => {
    // OYO deep link format
    const checkIn = hotelForm.checkIn || format(new Date(), "yyyy-MM-dd");
    const checkOut =
      hotelForm.checkOut ||
      format(new Date(Date.now() + 86400000), "yyyy-MM-dd");
    const url = `https://www.oyorooms.com/search/?location=${encodeURIComponent(hotelForm.city)}&checkin=${checkIn}&checkout=${checkOut}&guests=${hotelForm.guests}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleFlightSearch = () => {
    // MakeMyTrip deep link format
    const dateFormatted = flightForm.date
      ? format(new Date(flightForm.date), "dd/MM/yyyy")
      : format(new Date(), "dd/MM/yyyy");
    const url = `https://www.makemytrip.com/flight/search?itinerary=${encodeURIComponent(flightForm.from)}-${encodeURIComponent(flightForm.to)}-${dateFormatted}&tripType=${flightForm.tripType === "roundtrip" ? "R" : "O"}&paxType=A-${flightForm.travelers}_C-0_I-0&cabinClass=E`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const today = format(new Date(), "yyyy-MM-dd");

  return (
    <section className="py-16 bg-gradient-to-b from-muted/30 to-background">
      <div className="container mx-auto px-4">
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
            Book Your Travel
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Search and book flights, trains, buses, and hotels directly from our trusted
            partners — MakeMyTrip, IRCTC, RedBus, and OYO.
          </p>
        </div>

        <Card className="max-w-4xl mx-auto shadow-xl border-0 bg-card/80 backdrop-blur-sm">
          <CardContent className="p-0">
            <Tabs defaultValue="flights" className="w-full">
              <TabsList className="w-full flex scroll-x justify-start sm:grid sm:grid-cols-4 rounded-b-none h-auto min-h-14 bg-muted/50">
                <TabsTrigger
                  value="flights"
                  className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-none rounded-tl-lg h-full text-sm md:text-base"
                >
                  <Plane className="h-4 w-4" />
                  <span className="hidden sm:inline">Flights</span>
                  <span className="sm:hidden">✈️</span>
                </TabsTrigger>
                <TabsTrigger
                  value="trains"
                  className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-none h-full text-sm md:text-base"
                >
                  <Train className="h-4 w-4" />
                  <span className="hidden sm:inline">Trains</span>
                  <span className="sm:hidden">🚆</span>
                </TabsTrigger>
                <TabsTrigger
                  value="buses"
                  className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-none h-full text-sm md:text-base"
                >
                  <Bus className="h-4 w-4" />
                  <span className="hidden sm:inline">Buses</span>
                  <span className="sm:hidden">🚌</span>
                </TabsTrigger>
                <TabsTrigger
                  value="hotels"
                  className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground rounded-none rounded-tr-lg h-full text-sm md:text-base"
                >
                  <Hotel className="h-4 w-4" />
                  <span className="hidden sm:inline">Hotels</span>
                  <span className="sm:hidden">🏨</span>
                </TabsTrigger>
              </TabsList>

              {/* Flights Tab */}
              <TabsContent value="flights" className="p-6 mt-0">
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-primary" /> From
                    </Label>
                    <Select
                      value={flightForm.from}
                      onValueChange={(v) =>
                        setFlightForm({ ...flightForm, from: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select city" />
                      </SelectTrigger>
                      <SelectContent>
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-accent" /> To
                    </Label>
                    <Select
                      value={flightForm.to}
                      onValueChange={(v) =>
                        setFlightForm({ ...flightForm, to: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select city" />
                      </SelectTrigger>
                      <SelectContent>
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <Calendar className="h-3 w-3" /> Departure
                    </Label>
                    <Input
                      type="date"
                      min={today}
                      value={flightForm.date}
                      onChange={(e) =>
                        setFlightForm({ ...flightForm, date: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <Users className="h-3 w-3" /> Travelers
                    </Label>
                    <Select
                      value={flightForm.travelers}
                      onValueChange={(v) =>
                        setFlightForm({ ...flightForm, travelers: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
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
                    <Label className="text-xs font-medium">Trip Type</Label>
                    <Select
                      value={flightForm.tripType}
                      onValueChange={(v) =>
                        setFlightForm({ ...flightForm, tripType: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="oneway">One Way</SelectItem>
                        <SelectItem value="roundtrip">Round Trip</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  className="w-full mt-6 gap-2 bg-[#eb5757] hover:bg-[#d94c4c] text-white"
                  size="lg"
                  onClick={handleFlightSearch}
                  disabled={!flightForm.from || !flightForm.to}
                >
                  Search on MakeMyTrip
                  <ExternalLink className="h-4 w-4" />
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-2">
                  You'll be redirected to MakeMyTrip to complete your booking
                </p>
              </TabsContent>

              {/* Trains Tab */}
              <TabsContent value="trains" className="p-6 mt-0">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-primary" /> From
                    </Label>
                    <Select
                      value={trainForm.from}
                      onValueChange={(v) =>
                        setTrainForm({ ...trainForm, from: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select city" />
                      </SelectTrigger>
                      <SelectContent>
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-accent" /> To
                    </Label>
                    <Select
                      value={trainForm.to}
                      onValueChange={(v) =>
                        setTrainForm({ ...trainForm, to: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select city" />
                      </SelectTrigger>
                      <SelectContent>
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <Calendar className="h-3 w-3" /> Date
                    </Label>
                    <Input
                      type="date"
                      min={today}
                      value={trainForm.date}
                      onChange={(e) =>
                        setTrainForm({ ...trainForm, date: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Class</Label>
                    <Select
                      value={trainForm.class}
                      onValueChange={(v) =>
                        setTrainForm({ ...trainForm, class: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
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
                  className="w-full mt-6 gap-2 bg-[#e23744] hover:bg-[#c7303d] text-white"
                  size="lg"
                  onClick={handleTrainSearch}
                  disabled={!trainForm.from || !trainForm.to}
                >
                  Search on IRCTC
                  <ExternalLink className="h-4 w-4" />
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-2">
                  You'll be redirected to IRCTC to complete your booking
                </p>
              </TabsContent>

              {/* Buses Tab */}
              <TabsContent value="buses" className="p-6 mt-0">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-primary" /> From
                    </Label>
                    <Select
                      value={busForm.from}
                      onValueChange={(v) => setBusForm({ ...busForm, from: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select city" />
                      </SelectTrigger>
                      <SelectContent>
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-accent" /> To
                    </Label>
                    <Select
                      value={busForm.to}
                      onValueChange={(v) => setBusForm({ ...busForm, to: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select city" />
                      </SelectTrigger>
                      <SelectContent>
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <Calendar className="h-3 w-3" /> Date
                    </Label>
                    <Input
                      type="date"
                      min={today}
                      value={busForm.date}
                      onChange={(e) =>
                        setBusForm({ ...busForm, date: e.target.value })
                      }
                    />
                  </div>
                </div>

                <Button
                  className="w-full mt-6 gap-2 bg-[#d84e55] hover:bg-[#c24249] text-white"
                  size="lg"
                  onClick={handleBusSearch}
                  disabled={!busForm.from || !busForm.to}
                >
                  Search on RedBus
                  <ExternalLink className="h-4 w-4" />
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-2">
                  You'll be redirected to RedBus to complete your booking
                </p>
              </TabsContent>

              {/* Hotels Tab */}
              <TabsContent value="hotels" className="p-6 mt-0">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-primary" /> City
                    </Label>
                    <Select
                      value={hotelForm.city}
                      onValueChange={(v) =>
                        setHotelForm({ ...hotelForm, city: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select city" />
                      </SelectTrigger>
                      <SelectContent>
                        {POPULAR_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <Calendar className="h-3 w-3" /> Check-in
                    </Label>
                    <Input
                      type="date"
                      min={today}
                      value={hotelForm.checkIn}
                      onChange={(e) =>
                        setHotelForm({ ...hotelForm, checkIn: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <Calendar className="h-3 w-3" /> Check-out
                    </Label>
                    <Input
                      type="date"
                      min={hotelForm.checkIn || today}
                      value={hotelForm.checkOut}
                      onChange={(e) =>
                        setHotelForm({ ...hotelForm, checkOut: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1.5">
                      <Users className="h-3 w-3" /> Guests
                    </Label>
                    <Select
                      value={hotelForm.guests}
                      onValueChange={(v) =>
                        setHotelForm({ ...hotelForm, guests: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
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
                  className="w-full mt-6 gap-2 bg-[#ee2e24] hover:bg-[#d4291f] text-white"
                  size="lg"
                  onClick={handleHotelSearch}
                  disabled={!hotelForm.city}
                >
                  Search on OYO
                  <ExternalLink className="h-4 w-4" />
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-2">
                  You'll be redirected to OYO to complete your booking
                </p>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Partner Logos */}
        <div className="flex flex-wrap items-center justify-center gap-6 md:gap-8 mt-8 opacity-60">
          <div className="text-center">
            <div className="text-xl md:text-2xl font-bold text-[#eb5757]">MakeMyTrip</div>
            <span className="text-xs text-muted-foreground">Flights</span>
          </div>
          <div className="w-px h-8 bg-border hidden sm:block" />
          <div className="text-center">
            <div className="text-xl md:text-2xl font-bold text-[#e23744]">IRCTC</div>
            <span className="text-xs text-muted-foreground">Trains</span>
          </div>
          <div className="w-px h-8 bg-border hidden sm:block" />
          <div className="text-center">
            <div className="text-xl md:text-2xl font-bold text-[#d84e55]">redBus</div>
            <span className="text-xs text-muted-foreground">Buses</span>
          </div>
          <div className="w-px h-8 bg-border hidden sm:block" />
          <div className="text-center">
            <div className="text-xl md:text-2xl font-bold text-[#ee2e24]">OYO</div>
            <span className="text-xs text-muted-foreground">Hotels</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default BookingHub;
