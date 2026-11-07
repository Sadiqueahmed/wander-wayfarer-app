import { Link } from "react-router-dom";
import { FileCheck2 } from "lucide-react";
import { Section, TripCard } from "@/components/design";
import { TRIP_TEMPLATES, templatePlanLink } from "@/data/tripTemplates";

/** Starter routes. Each opens the planner with the start and end filled in. */
const TripTemplates = () => (
  <Section
    id="trip-templates"
    eyebrow="Start from a route"
    title="Classic Northeast road trips"
    description="Real routes riders take every season. Pick one and the planner fills in the start and end for you."
    link={{ to: "/plan", label: "Plan your own" }}
  >
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {TRIP_TEMPLATES.map((t) => (
        <TripCard
          key={t.id}
          title={t.title}
          from={t.from}
          to={t.to}
          distanceKm={t.distanceKm}
          image={t.image}
          href={templatePlanLink(t)}
          actions={
            <div className="w-full space-y-2">
              <p className="text-sm leading-relaxed text-muted-foreground">{t.summary}</p>
              <p className="flex items-center gap-1.5 text-xs font-medium tabular-nums text-muted-foreground">
                <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                {t.days} days · {t.permit ? `${t.permit} needed` : "No permit needed"}
              </p>
            </div>
          }
        />
      ))}
    </div>
    <p className="mt-4 text-xs text-muted-foreground">
      Distances are approximate. Permit rules change; check the{" "}
      <Link to="/me?tab=permits" className="font-medium text-primary underline-offset-4 hover:underline">
        permit tools
      </Link>{" "}
      before you go.
    </p>
  </Section>
);

export default TripTemplates;
