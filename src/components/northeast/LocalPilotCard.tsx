/**
 * LocalPilotCard — Profile card for a verified hill-driving specialist.
 * Part of the 'Book a Pilot' marketplace feature.
 */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Star, ShieldCheck, Languages, Car, Phone, Mountain, BookOpen, Compass, Camera, Snowflake } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export type PilotExpertise =
  | "high-altitude"
  | "local-history"
  | "wildlife-safari"
  | "photography-guide"
  | "off-road"
  | "snow-driving"
  | "cultural-immersion"
  | "border-permits";

const EXPERTISE_CONFIG: Record<PilotExpertise, { label: string; icon: typeof Mountain; className: string }> = {
  "high-altitude": { label: "High-Altitude Certified", icon: Mountain, className: "bg-danger/10 text-danger border-danger/20" },
  "local-history": { label: "Local History Expert", icon: BookOpen, className: "bg-river/10 text-river border-river/20" },
  "wildlife-safari": { label: "Wildlife Safari Pro", icon: Compass, className: "bg-forest/10 text-forest border-forest/20" },
  "photography-guide": { label: "Photography Guide", icon: Camera, className: "bg-accent/20 text-accent-foreground border-accent/30" },
  "off-road": { label: "Off-Road Specialist", icon: Car, className: "bg-travel-warning/10 text-travel-warning border-travel-warning/20" },
  "snow-driving": { label: "Snow Driving Expert", icon: Snowflake, className: "bg-river/10 text-river border-river/20" },
  "cultural-immersion": { label: "Cultural Immersion", icon: BookOpen, className: "bg-primary/10 text-primary border-primary/20" },
  "border-permits": { label: "Border Permit Specialist", icon: ShieldCheck, className: "bg-safe/10 text-safe border-safe/30" },
};

export interface Pilot {
  id: string;
  name: string;
  avatar?: string;
  rating: number;
  reviews: number;
  experience: string;
  hillCertified: boolean;
  languages: string[];
  vehicleTypes: string[];
  baseLocation: string;
  pricePerDay: number;
  speciality?: string;
  available: boolean;
  state: string;
  expertise?: PilotExpertise[];
}

export const SAMPLE_PILOTS: Pilot[] = [
  {
    id: "p1",
    name: "Tenzin Norbu",
    rating: 4.9,
    reviews: 142,
    experience: "12 years",
    hillCertified: true,
    languages: ["Hindi", "English", "Tibetan", "Monpa"],
    vehicleTypes: ["SUV", "4WD"],
    baseLocation: "Tawang, Arunachal Pradesh",
    pricePerDay: 3500,
    speciality: "High-altitude passes (Sela, Bumla)",
    available: true,
    state: "Arunachal Pradesh",
    expertise: ["high-altitude", "snow-driving", "border-permits"],
  },
  {
    id: "p2",
    name: "Bhaskar Dey",
    rating: 4.8,
    reviews: 98,
    experience: "8 years",
    hillCertified: true,
    languages: ["Bengali", "Hindi", "English", "Khasi"],
    vehicleTypes: ["Sedan", "SUV"],
    baseLocation: "Shillong, Meghalaya",
    pricePerDay: 2800,
    speciality: "Living Root Bridges & Cherrapunji routes",
    available: true,
    state: "Meghalaya",
    expertise: ["local-history", "photography-guide", "off-road"],
  },
  {
    id: "p3",
    name: "Alem Longkumer",
    rating: 4.7,
    reviews: 67,
    experience: "6 years",
    hillCertified: false,
    languages: ["Nagamese", "Hindi", "English", "Ao"],
    vehicleTypes: ["SUV", "Pickup"],
    baseLocation: "Kohima, Nagaland",
    pricePerDay: 2500,
    speciality: "Hornbill Festival circuits & tribal villages",
    available: false,
    state: "Nagaland",
    expertise: ["cultural-immersion", "local-history"],
  },
  {
    id: "p4",
    name: "Rina Sorang",
    rating: 4.9,
    reviews: 203,
    experience: "15 years",
    hillCertified: true,
    languages: ["Hindi", "English", "Nyishi", "Apatani"],
    vehicleTypes: ["4WD", "SUV"],
    baseLocation: "Ziro, Arunachal Pradesh",
    pricePerDay: 3200,
    speciality: "Ziro Valley, Daporijo & tribal immersion treks",
    available: true,
    state: "Arunachal Pradesh",
    expertise: ["high-altitude", "cultural-immersion", "border-permits"],
  },
  {
    id: "p5",
    name: "Karma Tshering",
    rating: 4.8,
    reviews: 176,
    experience: "10 years",
    hillCertified: true,
    languages: ["Hindi", "English", "Sikkimese", "Nepali"],
    vehicleTypes: ["SUV", "4WD"],
    baseLocation: "Gangtok, Sikkim",
    pricePerDay: 3000,
    speciality: "Nathu La, Gurudongmar & North Sikkim circuits",
    available: true,
    state: "Sikkim",
    expertise: ["high-altitude", "snow-driving", "photography-guide"],
  },
  {
    id: "p6",
    name: "Lalremruata",
    rating: 4.6,
    reviews: 54,
    experience: "5 years",
    hillCertified: false,
    languages: ["Mizo", "Hindi", "English"],
    vehicleTypes: ["SUV", "Sedan"],
    baseLocation: "Aizawl, Mizoram",
    pricePerDay: 2200,
    speciality: "Phawngpui Blue Mountain & Myanmar border tours",
    available: true,
    state: "Mizoram",
    expertise: ["cultural-immersion", "off-road", "border-permits"],
  },
  {
    id: "p7",
    name: "Bijoy Singha",
    rating: 4.7,
    reviews: 89,
    experience: "9 years",
    hillCertified: true,
    languages: ["Assamese", "Hindi", "English"],
    vehicleTypes: ["SUV", "Sedan", "Tempo Traveller"],
    baseLocation: "Kaziranga, Assam",
    pricePerDay: 2600,
    speciality: "Kaziranga safari routes & Majuli Island logistics",
    available: true,
    state: "Assam",
    expertise: ["wildlife-safari", "photography-guide"],
  },
  {
    id: "p8",
    name: "Thangjam Ibomcha",
    rating: 4.8,
    reviews: 112,
    experience: "11 years",
    hillCertified: true,
    languages: ["Meitei", "Hindi", "English"],
    vehicleTypes: ["SUV", "4WD"],
    baseLocation: "Imphal, Manipur",
    pricePerDay: 2800,
    speciality: "Loktak Lake, Dzukou Valley & INA heritage trails",
    available: true,
    state: "Manipur",
    expertise: ["high-altitude", "local-history", "cultural-immersion"],
  },
  {
    id: "p9",
    name: "Ujjwal Debnath",
    rating: 4.6,
    reviews: 48,
    experience: "7 years",
    hillCertified: false,
    languages: ["Bengali", "Hindi", "English", "Kokborok"],
    vehicleTypes: ["Sedan", "SUV"],
    baseLocation: "Agartala, Tripura",
    pricePerDay: 2000,
    speciality: "Unakoti rock carvings, Neermahal water palace & tea estates",
    available: true,
    state: "Tripura",
    expertise: ["local-history", "cultural-immersion", "photography-guide"],
  },
];

interface LocalPilotCardProps {
  pilot: Pilot;
  compact?: boolean;
}

const LocalPilotCard = ({ pilot, compact = false }: LocalPilotCardProps) => {
  const { toast } = useToast();

  const handleBook = () => {
    toast({
      title: `📞 Booking Request Sent`,
      description: `Your request to book ${pilot.name} has been sent. Expect a call within 2 hours.`,
    });
  };

  return (
    <Card className={`overflow-hidden ${!pilot.available ? "opacity-70" : ""}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <Avatar className="h-14 w-14 border-2 border-forest/20 flex-shrink-0">
            <AvatarImage src={pilot.avatar} alt={pilot.name} />
            <AvatarFallback className="bg-forest/10 text-forest font-bold text-sm">
              {pilot.name.split(" ").map(n => n[0]).join("")}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-bold text-sm">{pilot.name}</h4>
              {pilot.hillCertified && (
                <Badge className="bg-forest/10 text-forest border-forest/20 text-xs px-1.5 py-0.5 gap-1">
                  <ShieldCheck className="h-3 w-3" />
                  Hill Certified
                </Badge>
              )}
              {!pilot.available && (
                <Badge variant="secondary" className="text-xs">Unavailable</Badge>
              )}
            </div>

            <div className="flex items-center gap-1 mt-0.5">
              <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
              <span className="text-sm font-semibold">{pilot.rating}</span>
              <span className="text-xs text-muted-foreground">({pilot.reviews} trips)</span>
              <span className="text-xs text-muted-foreground">· {pilot.experience}</span>
            </div>

            {/* Expertise badges */}
            {pilot.expertise && pilot.expertise.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {pilot.expertise.map((exp) => {
                  const cfg = EXPERTISE_CONFIG[exp];
                  const ExpIcon = cfg.icon;
                  return (
                    <Badge key={exp} variant="outline" className={`text-xs px-1.5 py-0.5 gap-1 ${cfg.className}`}>
                      <ExpIcon className="h-3 w-3" />
                      {cfg.label}
                    </Badge>
                  );
                })}
              </div>
            )}

            {/* Language badges */}
            <div className="flex flex-wrap gap-1 mt-1.5">
              {pilot.languages.map((lang) => {
                const isNE = ["Assamese", "Khasi", "Nagamese", "Mizo", "Meitei", "Kokborok", "Monpa", "Nyishi", "Apatani", "Ao", "Sikkimese", "Tibetan"].includes(lang);
                return (
                  <Badge
                    key={lang}
                    variant="outline"
                    className={`text-xs px-1.5 py-0.5 ${isNE ? "bg-river/10 text-river border-river/20 font-medium" : ""}`}
                  >
                    {isNE && <Languages className="h-3 w-3 mr-0.5" />}
                    {lang}
                  </Badge>
                );
              })}
            </div>

            <div className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground">
              <Car className="h-3 w-3 flex-shrink-0" />
              <span>{pilot.vehicleTypes.join(", ")}</span>
            </div>

            {pilot.speciality && (
              <p className="text-xs text-river mt-1 font-medium">{pilot.speciality}</p>
            )}
          </div>
        </div>

        {!compact && (
          <div className="mt-3 flex items-center justify-between">
            <div>
              <span className="text-lg font-bold text-forest">₹{pilot.pricePerDay.toLocaleString()}</span>
              <span className="text-xs text-muted-foreground">/day</span>
            </div>
            <Button
              size="sm"
              disabled={!pilot.available}
              onClick={handleBook}
              className="bg-forest hover:bg-forest-light text-white"
            >
              <Phone className="h-3.5 w-3.5 mr-1.5" />
              Book Pilot
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default LocalPilotCard;
