import { ExternalLink } from "lucide-react";
import type { GuideSource } from "@/data/stateGuides";
import { formatCheckedOn } from "@/data/stateGuides";

/** "Sources, checked 8 Nov 2026:" and the list of links. Used by state guides and culture pages. */
const SourceList = ({ sources, checkedOn, className }: { sources: GuideSource[]; checkedOn: string; className?: string }) =>
  sources.length === 0 ? null : (
    <div className={className ?? "mt-4 text-sm text-muted-foreground"}>
      <p className="mb-1">Sources, checked {formatCheckedOn(checkedOn)}:</p>
      <ul className="space-y-1">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 text-primary hover:underline">
              <span>{s.label}</span>
              <ExternalLink className="mt-1 h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );

export default SourceList;
