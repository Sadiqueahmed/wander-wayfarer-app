import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Star, MapPin, Phone, Clock, ExternalLink, MessageSquareQuote, Sparkles, CarFront, UserCheck } from "lucide-react";
import type { RentalAgency } from "./rental-data";
import { NE_STATES } from "./rental-data";

interface Props {
  agency: RentalAgency;
}

const RentalAgencyCard = ({ agency }: Props) => {
  const handleCall = () => {
    if (agency.phone) {
      window.open(`tel:${agency.phone.replace(/\s/g, "")}`, "_self");
    }
  };

  const categoryLabel =
    agency.category === "car" ? "🚗 Cars" : agency.category === "bike" ? "🏍️ Bikes" : "🚗 Cars & 🏍️ Bikes";

  return (
    <Card className="overflow-hidden hover:shadow-md transition-shadow border-border/60">
      <CardContent className="p-4 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-semibold text-sm leading-tight text-foreground truncate">{agency.name}</h4>
              {agency.sponsored && (
                <Badge className="bg-[hsl(var(--earth))] text-[hsl(var(--earth-foreground))] text-[10px] px-1.5 py-0 shrink-0">
                  <Sparkles className="h-2.5 w-2.5 mr-0.5" />
                  Sponsored
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {agency.type} · {NE_STATES.find((s) => s.value === agency.state)?.label}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0 bg-[hsl(var(--forest))]/10 px-2 py-1 rounded-full">
            <Star className="h-3 w-3 fill-[hsl(var(--earth))] text-[hsl(var(--earth))]" />
            <span className="text-xs font-bold text-foreground">{agency.rating}</span>
            <span className="text-[10px] text-muted-foreground">({agency.reviewCount})</span>
          </div>
        </div>

        {/* Category & Drive type badges */}
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline" className="text-[10px] border-accent/40 text-accent">
            {categoryLabel}
          </Badge>
          <Badge
            variant="outline"
            className={`text-[10px] ${
              agency.driveType === "self-drive"
                ? "border-[hsl(var(--forest))]/40 text-[hsl(var(--forest))]"
                : agency.driveType === "with-driver"
                ? "border-[hsl(var(--river))]/40 text-[hsl(var(--river))]"
                : "border-[hsl(var(--earth))]/40 text-[hsl(var(--earth))]"
            }`}
          >
            {agency.driveType === "self-drive" && <><CarFront className="h-2.5 w-2.5 mr-0.5" /> Self-Drive</>}
            {agency.driveType === "with-driver" && <><UserCheck className="h-2.5 w-2.5 mr-0.5" /> With Driver</>}
            {agency.driveType === "both" && <>Self-Drive & With Driver</>}
          </Badge>
        </div>

        {/* Description */}
        <p className="text-xs text-muted-foreground leading-relaxed">{agency.description}</p>

        {/* Highlight quote */}
        {agency.highlight && (
          <div className="flex gap-2 p-2 rounded-md bg-muted/50 border border-border/40">
            <MessageSquareQuote className="h-3.5 w-3.5 text-[hsl(var(--river))] mt-0.5 shrink-0" />
            <p className="text-[11px] italic text-muted-foreground leading-relaxed">"{agency.highlight}"</p>
          </div>
        )}

        {/* Info row */}
        <div className="space-y-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3 w-3 shrink-0 text-[hsl(var(--river))]" />
            <span className="truncate">{agency.address}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-3 w-3 shrink-0 text-[hsl(var(--forest))]" />
            <span>{agency.hours}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-1">
          {agency.phone && (
            <Button
              size="sm"
              className="flex-1 bg-[hsl(142,71%,38%)] hover:bg-[hsl(142,71%,32%)] text-[hsl(var(--forest-foreground))] text-xs h-8"
              onClick={handleCall}
            >
              <Phone className="h-3 w-3 mr-1" />
              Call Now
            </Button>
          )}
          {agency.website && (
            <Button
              size="sm"
              variant="outline"
              className="flex-1 text-xs h-8"
              onClick={() => window.open(agency.website, "_blank")}
            >
              <ExternalLink className="h-3 w-3 mr-1" />
              Website
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default RentalAgencyCard;
