import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { MapPin, Phone, Clock, CarFront, UserCheck } from "lucide-react";
import { DRIVE_MODE_LABELS, vehiclesLabel, type RentalAgency } from "@/lib/listings/rentals";
import { listingPath } from "@/lib/listings/stays";
import { agencyListing } from "@/lib/listings/enquiry";
import { useContactHost } from "@/hooks/useEnquiries";
import { useMemo } from "react";

interface Props {
  agency: RentalAgency;
}

const RentalAgencyCard = ({ agency }: Props) => {
  const listing = useMemo(() => agencyListing(agency), [agency]);
  const { phone, onCall } = useContactHost(listing);

  return (
    <Card className="overflow-hidden hover:shadow-md transition-shadow border-border/60">
      <CardContent className="p-4 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-semibold text-sm leading-tight text-foreground truncate">
                <Link to={listingPath(agency)} className="-my-3 block py-3 hover:underline underline-offset-4 desk:my-0 desk:inline desk:py-0">
                  {agency.name}
                </Link>
              </h4>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {agency.town}, {agency.state}
            </p>
          </div>
        </div>

        {/* Category & Drive type badges */}
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline" className="text-[11px] border-accent/40 text-accent">
            {vehiclesLabel(agency.vehicles)}
          </Badge>
          <Badge
            variant="outline"
            className={`text-[11px] ${
              agency.driveMode === "self_drive"
                ? "border-[hsl(var(--forest))]/40 text-[hsl(var(--forest))]"
                : agency.driveMode === "with_driver"
                ? "border-[hsl(var(--river))]/40 text-[hsl(var(--river))]"
                : "border-[hsl(var(--earth))]/40 text-[hsl(var(--earth))]"
            }`}
          >
            {agency.driveMode === "self_drive" && <CarFront className="h-2.5 w-2.5 mr-0.5" />}
            {agency.driveMode === "with_driver" && <UserCheck className="h-2.5 w-2.5 mr-0.5" />}
            {DRIVE_MODE_LABELS[agency.driveMode]}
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
          {agency.hours && (
            <div className="flex items-center gap-1.5">
              <Clock className="h-3 w-3 shrink-0 text-[hsl(var(--forest))]" />
              <span>{agency.hours}</span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-1">
          <Button asChild size="sm" variant="outline" className="h-10 flex-1 text-xs desk:h-8">
            <Link to={listingPath(agency)}>Details</Link>
          </Button>
          {phone && (
            <Button
              asChild
              size="sm"
              className="flex-1 bg-[hsl(142,71%,38%)] hover:bg-[hsl(142,71%,32%)] text-[hsl(var(--forest-foreground))] h-10 text-xs desk:h-8"
            >
              <a href={`tel:+${phone}`} onClick={onCall}>
                <Phone className="h-3 w-3 mr-1" />
                Call Now
              </a>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default RentalAgencyCard;
