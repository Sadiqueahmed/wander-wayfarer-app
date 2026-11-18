/**
 * A ring around a rider's face while they have a live moment, Instagram-style:
 * the brand gradient with a soft glow when there's something you haven't
 * watched, a thin grey ring once you have. A ringed face is a button that plays
 * their moments. With nothing live it renders the face as given (through
 * `otherwise`, e.g. a link to their profile). It doesn't pulse: the breathing
 * dot on road updates is the one thing on screen that means "live right now".
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useMoments } from "./MomentsProvider";

interface Props {
  userId: string | null | undefined;
  /** For the button's name: "View Tenzin's moment". */
  name: string;
  /** Overrides the button name, e.g. "View your moment". */
  label?: string;
  children: ReactNode;
  /** Large faces (profiles) get a thicker ring. */
  size?: "sm" | "lg";
  className?: string;
  /** How to show the face with no live moment (default: as is). */
  otherwise?: (face: ReactNode) => ReactNode;
}

const MomentRing = ({ userId, name, label, children, size = "sm", className, otherwise }: Props) => {
  const { ringFor, openMoments } = useMoments();
  const ring = ringFor(userId);
  if (!ring || !userId) return <>{otherwise ? otherwise(children) : children}</>;

  return (
    <button
      type="button"
      onClick={() => openMoments(userId)}
      aria-label={(label ?? `View ${name}'s moment`) + (ring === "unseen" ? " (new)" : "")}
      data-moment-ring={ring}
      className={cn(
        "relative inline-flex shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        size === "lg" ? "p-[3px]" : "p-[2px]",
        ring === "unseen"
          ? "bg-gradient-to-tr from-brand via-clay to-river shadow-[0_0_14px_hsl(var(--brand)/0.45)]"
          : "bg-border",
        className,
      )}
    >
      <span className={cn("inline-flex rounded-full bg-background", size === "lg" ? "p-[3px]" : "p-[2px]")}>{children}</span>
    </button>
  );
};

export default MomentRing;
