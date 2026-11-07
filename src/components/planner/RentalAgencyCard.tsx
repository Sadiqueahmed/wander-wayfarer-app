import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Phone, Clock, CarFront, UserCheck } from "lucide-react";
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
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {agency.type} · {NE_STATES.find((s) => s.value === agency.state)?.label}
            </p>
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
        </div>
      </CardContent>
    </Card>
  );
};

export default RentalAgencyCard;
