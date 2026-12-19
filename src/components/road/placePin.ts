/**
 * Pins for pumps and places to eat on the Ride Mode map (R2.4, R1.47).
 * A teardrop in the kind's colour with its icon (a fuel pump, a fork and
 * knife), so a new rider reads "petrol pump" before anything else, and a small
 * number badge matching the list row. The pump before a long stretch without
 * fuel (R1.35d) gets an amber ring and a "Last fuel" tag. Plain DOM: the map
 * engine takes elements, not React.
 */
import { EARTH } from "@/lib/palette";
import type { RidePlace } from "@/lib/rideStops";

// Lucide's Fuel and UtensilsCrossed, the same icons as the Fuel / Dhaba buttons.
export const PLACE_ICON_PATHS: Record<RidePlace["kind"], string> = {
  fuel: '<line x1="3" x2="15" y1="22" y2="22"/><line x1="4" x2="14" y1="9" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
  food: '<path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8"/><path d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7"/><path d="m2.1 21.8 6.4-6.3"/><path d="m19 5-7 7"/>',
};

export const PLACE_COLOR: Record<RidePlace["kind"], string> = { fuel: EARTH.slate, food: EARTH.clay };

const svg = (kind: RidePlace["kind"], size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PLACE_ICON_PATHS[kind]}</svg>`;

const pinSize = (selected: boolean) => (selected ? 44 : 36);

/**
 * How far below the pin's top its tip is: the turned square's centre plus half its diagonal.
 * The pin element is exactly this tall, so anchor "bottom" puts the tip on the place.
 */
export const pinTipHeight = (selected: boolean) => {
  const size = pinSize(selected);
  return Math.round(size / 2 + size * Math.SQRT1_2);
};

/**
 * The pin: anchor it at "bottom" (the tip is the spot).
 * Never give the root an inline `position`: the map engine places markers with
 * its own `position:absolute` class plus a translate, and an inline
 * `position:relative` beats that class, so every pin also gets shifted by the
 * pins before it and floats off its place (R1.49).
 */
export function placePinEl(p: RidePlace, opts: { number: number; selected: boolean; lastFuel?: boolean }): HTMLElement {
  const size = pinSize(opts.selected);
  const tip = pinTipHeight(opts.selected);
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", `${opts.number}. ${p.name}${p.detail ? `, ${p.detail}` : ""}${opts.lastFuel ? ", last fuel for a long stretch" : ""}`);
  el.style.cssText = `width:${size}px;height:${tip}px;padding:0;border:0;background:none;cursor:pointer;z-index:${opts.selected ? 3 : opts.lastFuel ? 2 : 1}`;

  // The teardrop: a square with three round corners, turned so the sharp one points down.
  const drop = document.createElement("span");
  drop.style.cssText = [
    `position:absolute;left:0;top:0;box-sizing:border-box;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center`,
    `background:${PLACE_COLOR[p.kind]};border-radius:50% 50% 50% 0;transform:rotate(-45deg)`,
    `border:${opts.lastFuel ? `3px solid ${EARTH.amber}` : "2px solid #fff"}`,
    opts.selected ? `box-shadow:0 0 0 3px #fff,0 3px 10px rgba(0,0,0,.45)` : "box-shadow:0 2px 6px rgba(0,0,0,.35)",
  ].join(";");
  const icon = document.createElement("span");
  icon.style.cssText = "display:flex;transform:rotate(45deg)";
  icon.innerHTML = svg(p.kind, Math.round(size * 0.5));
  drop.appendChild(icon);
  el.appendChild(drop);

  // The list number, small, on the shoulder.
  const badge = document.createElement("span");
  badge.textContent = String(opts.number);
  badge.style.cssText = [
    "position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 4px;border-radius:9999px",
    "display:flex;align-items:center;justify-content:center;font:700 11px/1 system-ui,sans-serif",
    `background:#fff;color:${EARTH.espresso};border:1.5px solid ${PLACE_COLOR[p.kind]}`,
  ].join(";");
  el.appendChild(badge);

  if (opts.lastFuel) {
    const tag = document.createElement("span");
    tag.textContent = "Last fuel";
    tag.style.cssText = [
      `position:absolute;left:50%;top:${tip + 2}px;transform:translateX(-50%);white-space:nowrap`,
      `padding:2px 6px;border-radius:6px;background:${EARTH.amber};color:#fff;font:700 10px/1.2 system-ui,sans-serif`,
    ].join(";");
    el.appendChild(tag);
  }
  return el;
}
