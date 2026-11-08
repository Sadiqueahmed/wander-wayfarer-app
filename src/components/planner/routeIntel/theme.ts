/** Colours and number formats shared by the route-intel pieces. */
export const INK = "hsl(var(--foreground))";
export const MUTED = "hsl(var(--muted-foreground))";
export const FAINT = "hsl(var(--border))";
export const AMBER = "hsl(var(--brand))";
export const SERIOUS = "hsl(var(--danger))";
export const WARNING = "hsl(var(--primary))";

export const fmtM = (m: number) => `${Math.round(m).toLocaleString("en-IN")} m`;
export const fmtKm = (km: number) => `${Math.round(km).toLocaleString("en-IN")} km`;
export const fmtDur = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
};
export const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
