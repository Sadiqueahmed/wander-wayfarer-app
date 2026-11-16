import { Link } from "react-router-dom";
import { FileCheck2 } from "lucide-react";
import { ScrollItem, ScrollRow, Section, TripCard } from "@/components/design";
import { TRIP_TEMPLATES, templateDistanceKm, templatePlanLink } from "@/data/tripTemplates";

/** Trip templates (P4.4). Each opens the planner with every stop and the days filled in. */
const TripTemplates = () => (
  <Section
    id="trip-templates"
    eyebrow="Start from a route"
    title="Classic Northeast road trips"
    description="Real routes riders take every season. Pick one and the planner fills in every stop and a day-by-day plan; change anything, then save it as yours."
    link={{ to: "/plan", label: "Plan your own" }}
    compactHeader
  >
    <ScrollRow label="Trip routes" className="sm:grid-cols-2 lg:grid-cols-3">
      {TRIP_TEMPLATES.map((t) => (
        <ScrollItem key={t.id}>
        <TripCard
          key={t.id}
          title={t.title}
          from={t.from}
          to={t.to === t.from ? `${t.to} (loop)` : t.to}
          stops={new Set(t.stops.map((s) => s.name)).size}
          distanceKm={templateDistanceKm(t)}
          image={t.image}
          href={templatePlanLink(t)}
          actions={
            <div className="w-full space-y-2">
              <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground sm:line-clamp-none">{t.summary}</p>
              <p className="flex items-center gap-1.5 text-xs font-medium tabular-nums text-muted-foreground">
                <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                {t.days.length} days · {t.permit ? `${t.permit} needed` : "No permit needed"}
              </p>
            </div>
          }
        />
        </ScrollItem>
      ))}
    </ScrollRow>
    <p className="mt-3 text-xs text-muted-foreground sm:mt-4">
      Distances and riding times are approximate. Permit rules change; check the{" "}
      <Link to="/permits" className="font-medium text-primary underline-offset-4 hover:underline">
        permit tools
      </Link>{" "}
      before you go.
    </p>
  </Section>
);

export default TripTemplates;
