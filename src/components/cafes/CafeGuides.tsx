/**
 * Guide collections on /cafes (R1.45i), in the style of Apple Maps Guides: a
 * three-photo mosaic cover, a title and a one-line promise. Tapping one
 * narrows the list below; tapping it again shows every cafe.
 */
import type { CafeGuideId } from "@/lib/cafes";
import { cn } from "@/lib/utils";

export interface GuideCard {
  id: CafeGuideId;
  title: string;
  blurb: string;
  count: number;
  images: string[];
}

interface Props {
  guides: GuideCard[];
  active: CafeGuideId | null;
  onPick: (id: CafeGuideId | null) => void;
  className?: string;
}

const CafeGuides = ({ guides, active, onPick, className }: Props) => {
  if (guides.length === 0) return null;
  return (
    <ul
      aria-label="Guides"
      className={cn(
        "-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {guides.map((g) => {
        const on = active === g.id;
        const [a, b, c] = g.images;
        return (
          <li key={g.id} className="w-[13.5rem] shrink-0 snap-start sm:w-[14.5rem]">
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onPick(on ? null : g.id)}
              className="group block w-full rounded-[1.1rem] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <span
                className={cn(
                  "relative grid h-32 grid-cols-[1.25fr_1fr] grid-rows-2 gap-0.5 overflow-hidden rounded-[1.1rem] bg-muted transition-shadow",
                  on && "ring-[3px] ring-primary",
                )}
              >
                {a && <img src={a} alt="" loading="lazy" decoding="async" className={cn("h-full w-full object-cover", b ? "row-span-2" : "col-span-2 row-span-2")} />}
                {b && <img src={b} alt="" loading="lazy" decoding="async" className={cn("h-full w-full object-cover", !c && "row-span-2")} />}
                {c && <img src={c} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />}
                <span className="absolute bottom-2 left-2 rounded-full bg-espresso/55 px-2 py-0.5 text-xs font-bold text-white backdrop-blur-md">
                  {g.count} cafes
                </span>
              </span>
              <span className="mt-2 block text-[0.95rem] font-bold leading-snug text-foreground group-hover:underline">{g.title}</span>
              <span className="block text-xs text-muted-foreground">{g.blurb}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
};

export default CafeGuides;
