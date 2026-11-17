/**
 * GPX 1.1 export for Garmin Zūmo, Beeline Moto and handheld GPS units.
 * Stops are written both as <wpt> (points of interest) and a <rte> (for
 * devices that navigate routes); the calculated road geometry is the <trk>.
 */
import type { LatLng, Waypoint } from "@/types";

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const coord = (n: number) => n.toFixed(6);

export interface GpxInput {
  name: string;
  stops: Waypoint[];
  track: LatLng[];
  /** Optional elevations (m) for track points, same length as `track`. */
  trackElevM?: number[];
  createdAt?: Date;
}

export function buildGpx({ name, stops, track, trackElevM, createdAt = new Date() }: GpxInput): string {
  const title = escapeXml(name.trim() || "Ridgeloom route");
  const valid = stops.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng) && !(s.lat === 0 && s.lng === 0));
  const stopName = (s: Waypoint, i: number) => escapeXml(s.name.trim() || `Stop ${i + 1}`);
  const stopType = (s: Waypoint) => (s.type === "start" ? "Start" : s.type === "end" ? "Destination" : "Stop");

  const wpts = valid
    .map(
      (s, i) =>
        `  <wpt lat="${coord(s.lat)}" lon="${coord(s.lng)}">\n    <name>${stopName(s, i)}</name>\n    <type>${stopType(s)}</type>\n  </wpt>`,
    )
    .join("\n");

  const rtepts = valid
    .map((s, i) => `    <rtept lat="${coord(s.lat)}" lon="${coord(s.lng)}"><name>${stopName(s, i)}</name></rtept>`)
    .join("\n");

  const useElev = !!trackElevM && trackElevM.length === track.length;
  const trkpts = track
    .map((p, i) =>
      useElev
        ? `      <trkpt lat="${coord(p.lat)}" lon="${coord(p.lng)}"><ele>${trackElevM![i].toFixed(1)}</ele></trkpt>`
        : `      <trkpt lat="${coord(p.lat)}" lon="${coord(p.lng)}"/>`,
    )
    .join("\n");

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<gpx version="1.1" creator="Ridgeloom" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">`,
    `  <metadata>\n    <name>${title}</name>\n    <time>${createdAt.toISOString()}</time>\n  </metadata>`,
    wpts,
    valid.length >= 2 ? `  <rte>\n    <name>${title}</name>\n${rtepts}\n  </rte>` : "",
    track.length >= 2 ? `  <trk>\n    <name>${title}</name>\n    <trkseg>\n${trkpts}\n    </trkseg>\n  </trk>` : "",
    `</gpx>`,
    "",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

/** Safe filename from a trip title. */
export function gpxFilename(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "ridgeloom-route"}.gpx`;
}

export function downloadGpx(gpx: string, filename: string): void {
  const blob = new Blob([gpx], { type: "application/gpx+xml" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
