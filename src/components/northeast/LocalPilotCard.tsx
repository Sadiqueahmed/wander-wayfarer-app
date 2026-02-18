/**
 * LocalPilotCard — Profile card for a verified hill-driving specialist.
 * Part of the 'Book a Pilot' marketplace feature.
 */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Star, ShieldCheck, Languages, Car, Phone } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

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
}

// Sample pilot profiles for demo
export const SAMPLE_PILOTS: Pilot[] = [
  {
    id: "p1",
    name: "Tenzin Norbu",
    rating: 4.9,
    reviews: 142,
    experience: "12 years",
    hillCertified: true,
    languages: ["Hindi", "English", "Tibetan"],
    vehicleTypes: ["SUV", "4WD"],
    baseLocation: "Tawang, Arunachal Pradesh",
    pricePerDay: 3500,
    speciality: "High-altitude passes (Sela, Bumla)",
    available: true,
  },
  {
    id: "p2",
    name: "Bhaskar Dey",
    rating: 4.8,
    reviews: 98,
    experience: "8 years",
    hillCertified: true,
    languages: ["Bengali", "Hindi", "English"],
    vehicleTypes: ["Sedan", "SUV"],
    baseLocation: "Shillong, Meghalaya",
    pricePerDay: 2800,
    speciality: "Living Root Bridges & Cherrapunji routes",
    available: true,
  },
  {
    id: "p3",
    name: "Alem Longkumer",
    rating: 4.7,
    reviews: 67,
    experience: "6 years",
    hillCertified: false,
    languages: ["Nagamese", "Hindi", "English"],
    vehicleTypes: ["SUV", "Pickup"],
    baseLocation: "Kohima, Nagaland",
    pricePerDay: 2500,
    speciality: "Hornbill Festival circuits & tribal villages",
    available: false,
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

            <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
              <Languages className="h-3 w-3 flex-shrink-0" />
              <span>{pilot.languages.join(", ")}</span>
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
