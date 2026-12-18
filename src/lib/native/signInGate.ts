/**
 * The app asks for an account first (P11.8 B1b). Signed out, every screen
 * except these sends the rider to the launch screen. The website is not gated.
 * `/road` stays open so a signed-out rider can still reach emergency numbers.
 */
const OPEN_PREFIXES = ["/welcome", "/auth", "/reset-password", "/terms", "/privacy", "/delete-account", "/offline", "/road"];

/** Road is open, but Ride Mode and adding help points need an account. */
const GATED_UNDER_OPEN = ["/road/ride", "/road/help/add"];

export function isOpenSignedOut(pathname: string): boolean {
  if (GATED_UNDER_OPEN.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return false;
  return OPEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Where to send a signed-out rider, keeping the screen they asked for. */
export function welcomeUrl(pathname: string, search: string): string {
  const target = `${pathname}${search}`;
  return target === "/" ? "/welcome" : `/welcome?redirect=${encodeURIComponent(target)}`;
}
