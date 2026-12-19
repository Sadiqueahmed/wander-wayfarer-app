/**
 * The pin for a pump or a place to eat on Ride Mode's Fuel / Dhaba map (R2.4,
 * R1.46): slate for fuel, clay for food, with the row's number so pin 1 is
 * row 1 at a glance. The pump before a long stretch without fuel (R1.35d)
 * gets an amber ring.
 */
import { EARTH } from "@/lib/palette";
import type { RidePlace } from "@/lib/rideStops";

export function placePinEl(p: RidePlace, opts: { number: number; selected: boolean; lastFuel?: boolean }): HTMLElement {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", `${opts.number}. ${p.name}${p.detail ? `, ${p.detail}` : ""}${opts.lastFuel ? ", last fuel" : ""}`);
  const size = opts.selected ? 36 : 30;
  el.style.cssText = [
    `width:${size}px;height:${size}px;border-radius:9999px;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0`,
    `background:${p.kind === "fuel" ? EARTH.slate : EARTH.clay};color:#fff;font:700 ${opts.selected ? 16 : 14}px/1 system-ui,sans-serif`,
    `border:${opts.lastFuel ? `4px solid ${EARTH.amber}` : "2px solid #fff"}`,
    opts.selected ? `box-shadow:0 0 0 3px #fff,0 0 0 5px ${EARTH.forest}` : "box-shadow:0 1px 3px rgba(0,0,0,.35)",
    opts.selected ? "z-index:2" : "",
  ].join(";");
  el.textContent = String(opts.number);
  return el;
}

/** The rider: a blue dot with a white ring. */
export function meEl(): HTMLElement {
  const el = document.createElement("div");
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", "You");
  el.style.cssText = `width:18px;height:18px;border-radius:9999px;background:${EARTH.river};border:3px solid #fff;box-shadow:0 0 0 6px rgba(29,106,133,.25)`;
  return el;
}
