import { ExternalLink } from "lucide-react";
import type { GuideSource } from "@/data/stateGuides";
import { formatCheckedOn } from "@/data/stateGuides";

/** "Sources, checked 8 Nov 2026:" and the list of links. Used by state guides and culture pages. */
const SourceList = ({ sources, checkedOn, className }: { sources: GuideSource[]; checkedOn: string; className?: string }) =>
  sources.length === 0 ? null : (
    <div className={className ?? "mt-4 text-sm text-muted-foreground"}>
      <p className="mb-1">Sources, checked {formatCheckedOn(checkedOn)}:</p>
      <ul className="desk:space-y-1">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1 text-primary hover:underline desk:min-h-0 desk:items-start">
              <span>{s.label}</span>
              <ExternalLink className="h-3 w-3 shrink-0 sm:mt-1" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );

export default SourceList;
