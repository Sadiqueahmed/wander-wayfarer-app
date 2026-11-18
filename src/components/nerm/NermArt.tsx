/**
 * Shared NERM visuals: the dark backdrop (a real photo when the meet has one,
 * else faint contour lines and an amber glow) and the hairline countdown.
 */
import { cn } from "@/lib/utils";
import { countdownTo } from "@/lib/events/nerm";

/** Faint, generic contour lines: hills, not a map of any real place. */
export const Contours = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 400 300" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true" className={className}>
    {Array.from({ length: 11 }, (_, i) => (
      <path
        key={i}
        d={`M${20 + i * 6} ${280 - i * 18} C ${90 + i * 4} ${200 - i * 22}, ${170 + i * 3} ${250 - i * 20}, ${230 + i * 2} ${150 - i * 14} S ${340 - i * 2} ${90 - i * 8}, ${390 - i} ${60 - i * 6}`}
      />
    ))}
    <ellipse cx="300" cy="70" rx="38" ry="20" />
    <ellipse cx="300" cy="70" rx="22" ry="11" />
    <ellipse cx="300" cy="70" rx="8" ry="4" />
  </svg>
);

/**
 * "AI illustration", on any AI-generated image, so it's never taken for a
 * photo. In the text flow on phones (so it never covers a line); pass
 * `corner` to pin it top-right from sm up.
 */
export const AiChip = ({ className, corner = false }: { className?: string; corner?: boolean }) => (
  <span
    className={cn(
      "pointer-events-none z-10 w-fit rounded-full",
      corner && "sm:absolute sm:right-4 sm:top-4",
      "bg-black/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm",
      className,
    )}
  >
    AI illustration
  </span>
);

/**
 * The dark NERM backdrop. With a photo: the photo, darkened towards the text
 * side. Without: contour lines and an amber glow. (An AI illustration also
 * needs <AiChip>, placed by the caller in its text flow.)
 */
export function NermBackdrop({ photo, side = "left", focus = "object-[center_30%]" }: { photo?: string | null; side?: "left" | "bottom"; /** Where to crop the photo (an object-position class). */ focus?: string }) {
  if (photo) {
    return (
      <>
        <img src={photo} alt="" aria-hidden="true" className={cn("absolute inset-0 -z-20 h-full w-full object-cover", focus)} decoding="async" />
        <div
          aria-hidden="true"
          className={cn(
            "absolute inset-0 -z-10",
            side === "left"
              ? "bg-[linear-gradient(90deg,rgba(14,12,10,.94)_0%,rgba(14,12,10,.72)_40%,rgba(14,12,10,.15)_80%),linear-gradient(0deg,rgba(14,12,10,.8),transparent_55%)]"
              : "bg-[linear-gradient(0deg,rgba(14,12,10,.96)_15%,rgba(14,12,10,.55)_55%,rgba(14,12,10,.15))]",
          )}
        />
      </>
    );
  }
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
      <div className="absolute -right-36 -top-44 h-[32rem] w-[32rem] rounded-full bg-[radial-gradient(closest-side,rgba(245,158,11,.32),transparent)]" />
      <Contours className="absolute -right-10 -top-8 w-[min(34rem,80%)] text-amber-400/20" />
    </div>
  );
}

/** Days | hours | min until the meet starts, split by hairlines. */
export function NermCountdown({ startDate, now, className }: { startDate: string; now: Date; className?: string }) {
  const { days, hours, minutes } = countdownTo(startDate, now);
  const pad = (n: number) => String(n).padStart(2, "0");
  const parts = [
    { v: pad(days), l: "Days" },
    { v: pad(hours), l: "Hours" },
    { v: pad(minutes), l: "Min" },
  ];
  return (
    <div
      className={cn("flex", className)}
      role="timer"
      aria-label={`${days} ${days === 1 ? "day" : "days"}, ${hours} hours and ${minutes} minutes to go`}
    >
      {parts.map((p, i) => (
        <div key={p.l} className={cn("grid gap-0.5 px-4 sm:px-6", i === 0 ? "pl-0 sm:pl-0" : "border-l border-white/15")} aria-hidden="true">
          <span className="font-sans text-4xl font-light leading-none tracking-tighter tabular-nums sm:text-6xl">{p.v}</span>
          <span className="text-[11px] uppercase tracking-[0.16em] text-white/60">{p.l}</span>
        </div>
      ))}
    </div>
  );
}
