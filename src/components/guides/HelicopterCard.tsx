/**
 * The Tawang helicopter (P3.7): routes, the official booking desks and the
 * caveats, with the source and the date we checked it. Information only.
 * Shown on Tawang place pages, the Arunachal guide and the planner.
 */
import { ExternalLink, Phone, Plane } from "lucide-react";
import { TAWANG_HELICOPTER, telHref, type AirService } from "@/data/airServices";
import { formatCheckedOn } from "@/data/stateGuides";
import { cn } from "@/lib/utils";

interface Props {
  service?: AirService;
  /** Heading override, e.g. the planner's "Short on time, or Sela closed?". */
  title?: string;
  intro?: string;
  className?: string;
}

const HelicopterCard = ({ service = TAWANG_HELICOPTER, title, intro, className }: Props) => (
  <section
    id={service.id}
    aria-labelledby={`${service.id}-title`}
    className={cn("scroll-mt-24 rounded-2xl border border-border bg-card p-4 sm:p-5", className)}
  >
    <h2 id={`${service.id}-title`} className="flex items-center gap-2 font-display text-xl text-foreground">
      <Plane className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      {title ?? service.title}
    </h2>
    {intro && <p className="mt-1 text-sm text-muted-foreground">{intro}</p>}

    <ul className="mt-3 space-y-1.5 text-sm text-foreground">
      {service.routes.map((r) => (
        <li key={r.from}>
          {r.from} → {r.to}
          {r.duration && <span className="whitespace-nowrap text-muted-foreground"> · {r.duration}</span>}
        </li>
      ))}
    </ul>

    <h3 className="mt-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Booking desks</h3>
    <dl className="mt-1 grid grid-cols-[6.5rem_1fr] gap-x-2 gap-y-1.5 text-sm sm:gap-y-1">
      {service.desks.map((d) => (
        <div key={d.place} className="contents">
          <dt className="flex min-h-10 items-center self-start font-medium text-foreground sm:min-h-0">{d.place}</dt>
          <dd className="flex min-h-10 min-w-0 flex-col justify-center sm:min-h-0 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start sm:gap-x-2">
            {d.phone && (
              <a
                href={telHref(d.phone)}
                className="inline-flex min-h-10 items-center gap-1.5 self-start font-medium text-primary hover:underline sm:min-h-0"
                aria-label={`Call the ${d.place} helicopter desk, ${d.phone}`}
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {d.phone}
              </a>
            )}
            {d.note && <span className="text-muted-foreground">{d.note}</span>}
          </dd>
        </div>
      ))}
    </dl>

    <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-foreground/90 marker:text-muted-foreground">
      {service.caveats.map((c) => (
        <li key={c}>{c}</li>
      ))}
    </ul>

    <p className="mt-3 text-xs text-muted-foreground">
      Ridgeloom doesn't book flights. From{" "}
      <a
        href={service.source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-10 items-center gap-1 text-primary hover:underline sm:min-h-0"
      >
        {service.source.label}
        <ExternalLink className="h-3 w-3" aria-hidden="true" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>{" "}
      (updated {service.sourceUpdated}), checked {formatCheckedOn(service.checkedOn)}.
    </p>
  </section>
);

export default HelicopterCard;
