/**
 * CulturalSpotlight — Hidden Gem marker for local homestays and GI-tagged handicraft centers.
 * Displayed inline within AI itinerary days.
 */
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Gem, Home, ShoppingBag, Info, ExternalLink, Tag } from "lucide-react";

export type SpotlightType = "homestay" | "handicraft" | "hidden_gem";

export interface CulturalSpot {
  id: string;
  name: string;
  type: SpotlightType;
  location: string;
  description: string;
  giTag?: string; // GI (Geographical Indication) tag name
  priceRange?: string;
  contact?: string;
  mapsLink?: string;
}

// Curated cultural spots — expand via API/DB in production
export const CULTURAL_SPOTS: CulturalSpot[] = [
  {
    id: "cs1",
    name: "Majuli Pottery Cooperative",
    type: "handicraft",
    location: "Majuli Island, Assam",
    description: "Traditional Mishing tribal pottery crafted from Brahmaputra riverbed clay. Each piece is hand-formed using ancient techniques passed down through generations.",
    giTag: "Majuli Mask & Pottery (GI Tagged)",
    priceRange: "₹300 – ₹5,000",
  },
  {
    id: "cs2",
    name: "Naga Weaving Village — Khonoma",
    type: "handicraft",
    location: "Khonoma, Nagaland",
    description: "Asia's first green village. Home to master weavers creating authentic Naga shawls — the Angami, Lotha and Ao patterns are each unique to their tribes.",
    giTag: "Naga Shawl (GI Tagged)",
    priceRange: "₹1,500 – ₹15,000",
  },
  {
    id: "cs3",
    name: "Cherrapunji Homestay Network",
    type: "homestay",
    location: "Cherrapunji, Meghalaya",
    description: "Community-run homestays with Khasi families. Experience traditional food, bamboo crafts, and guide-led treks to living root bridges.",
    priceRange: "₹800 – ₹2,000/night",
  },
  {
    id: "cs4",
    name: "Ziro Apatani Heritage Weave",
    type: "handicraft",
    location: "Ziro, Arunachal Pradesh",
    description: "Intricate handloom textiles woven by Apatani women. UNESCO World Heritage Site context. Limited production makes these rare collector pieces.",
    giTag: "Ziro Apatani Handloom (UNESCO Buffer Zone)",
    priceRange: "₹2,000 – ₹12,000",
  },
  {
    id: "cs5",
    name: "River Tern Lodge",
    type: "hidden_gem",
    location: "Kaziranga, Assam",
    description: "Eco-lodge on the Brahmaputra banks with night-time rhino sightings. Bonfires, organic Assam tea, and naturalist guides included.",
    priceRange: "₹4,500 – ₹8,000/night",
  },
];

const TYPE_CONFIG: Record<SpotlightType, {
  label: string;
  icon: typeof Gem;
  badgeClass: string;
}> = {
  homestay: {
    label: "Local Homestay",
    icon: Home,
    badgeClass: "bg-earth/10 text-earth border-earth/30",
  },
  handicraft: {
    label: "GI-Tagged Craft",
    icon: ShoppingBag,
    badgeClass: "bg-river/10 text-river border-river/30",
  },
  hidden_gem: {
    label: "Hidden Gem",
    icon: Gem,
    badgeClass: "bg-forest/10 text-forest border-forest/30",
  },
};

interface CulturalSpotlightProps {
  spot: CulturalSpot;
}

const CulturalSpotlight = ({ spot }: CulturalSpotlightProps) => {
  const cfg = TYPE_CONFIG[spot.type];
  const Icon = cfg.icon;

  return (
    <Card className="border-l-4 border-l-forest bg-forest/5">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-forest/10 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Icon className="h-4 w-4 text-forest" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <Badge variant="outline" className={`text-xs ${cfg.badgeClass}`}>
                <Icon className="h-3 w-3 mr-1" />
                {cfg.label}
              </Badge>
              {spot.giTag && (
                <Badge variant="outline" className="text-xs bg-primary/5 text-primary border-primary/20">
                  <Tag className="h-3 w-3 mr-1" aria-hidden="true" />GI tagged
                </Badge>
              )}
            </div>
            <h4 className="font-bold text-sm">{spot.name}</h4>
            <p className="text-xs text-muted-foreground mb-1">{spot.location}</p>
            <p className="text-xs text-foreground/80 leading-relaxed">{spot.description}</p>
            {spot.giTag && (
              <p className="text-xs text-forest mt-1 font-medium">{spot.giTag}</p>
            )}
            <div className="flex items-center justify-between mt-2">
              {spot.priceRange && (
                <span className="text-xs font-semibold text-earth">{spot.priceRange}</span>
              )}
              {spot.mapsLink && (
                <a
                  href={spot.mapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-river flex items-center gap-1 hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  View on Map
                </a>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default CulturalSpotlight;
