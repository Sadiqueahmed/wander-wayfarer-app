/**
 * LocalPilotsSection — State-filtered pilot listing for the Northeast page.
 * Automatically shows pilots relevant to the selected state.
 */
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, ChevronRight } from "lucide-react";
import LocalPilotCard, { SAMPLE_PILOTS } from "./LocalPilotCard";

const STATES = [
  "All States",
  "Arunachal Pradesh",
  "Assam",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Sikkim",
  "Tripura",
];

interface LocalPilotsSectionProps {
  initialState?: string;
}

const LocalPilotsSection = ({ initialState }: LocalPilotsSectionProps) => {
  const [selectedState, setSelectedState] = useState(initialState || "All States");

  const filteredPilots = selectedState === "All States"
    ? SAMPLE_PILOTS
    : SAMPLE_PILOTS.filter(p => p.state === selectedState);

  const availableCount = filteredPilots.filter(p => p.available).length;

  return (
    <section className="py-16">
      <div className="container mx-auto px-4">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <Users className="h-5 w-5 text-forest" />
            <h2 className="text-3xl font-bold">Local Pilots & Guides</h2>
          </div>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Verified hill-driving specialists who speak local dialects and know every hairpin turn
          </p>
        </div>

        {/* State filter pills */}
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          {STATES.map((state) => {
            const count = state === "All States"
              ? SAMPLE_PILOTS.length
              : SAMPLE_PILOTS.filter(p => p.state === state).length;
            if (state !== "All States" && count === 0) return null;
            return (
              <Button
                key={state}
                variant={selectedState === state ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedState(state)}
                className="text-xs"
              >
                {state}
                {count > 0 && (
                  <Badge variant="secondary" className="ml-1.5 text-xs px-1.5 py-0">
                    {count}
                  </Badge>
                )}
              </Button>
            );
          })}
        </div>

        {/* Status bar */}
        <div className="flex items-center justify-center gap-4 mb-6 text-sm text-muted-foreground">
          <span>
            <span className="font-semibold text-foreground">{filteredPilots.length}</span> pilot{filteredPilots.length !== 1 ? "s" : ""}
            {selectedState !== "All States" && ` in ${selectedState}`}
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-safe" />
            <span className="font-semibold text-foreground">{availableCount}</span> available now
          </span>
        </div>

        {/* Pilot cards grid */}
        {filteredPilots.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {filteredPilots.map((pilot) => (
              <LocalPilotCard key={pilot.id} pilot={pilot} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-muted-foreground">
              No pilots registered in {selectedState} yet. Check back soon!
            </p>
          </div>
        )}

        {/* CTA */}
        <div className="text-center mt-8">
          <Button variant="outline" className="gap-2">
            Become a TripWeave Pilot
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
};

export default LocalPilotsSection;
