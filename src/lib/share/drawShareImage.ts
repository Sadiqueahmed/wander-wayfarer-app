/**
 * The link-preview image for a shared trip (P4.5): 1200x630, warm editorial.
 * Title, the key numbers and the stops on the left; a sketch of the route on
 * the right. Drawn in the browser when the rider turns sharing on, then
 * uploaded to the trip-share bucket, so no server has to render it.
 */
import { EARTH } from "@/lib/palette";
import { isLoop, routeLine, shareStats } from "@/lib/share/tripShare";

export const SHARE_IMAGE = { width: 1200, height: 630 } as const;

export interface ShareImageInput {
  title: string;
  stops: { name: string; lat: number; lng: number }[];
  /** Road geometry; the stops are joined with straight lines when it's missing. */
  route: { lat: number; lng: number }[];
  days: number;
  distanceKm: number | null;
}

const SERIF = '"DM Serif Display", Georgia, serif';
const SANS = "Inter, system-ui, sans-serif";
const INK = EARTH.espresso;
const MUTED = "#6B6157";
const PANEL = "#F2ECE3";
const LINE = "#9B4808";

/** Fit [lng, lat] points into a box, keeping the shape (longitude scaled by latitude). */
export function projectRoute(
  points: { lat: number; lng: number }[],
  box: { x: number; y: number; w: number; h: number },
): { x: number; y: number }[] {
  if (!points.length) return [];
  const meanLat = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const k = Math.cos((meanLat * Math.PI) / 180);
  const xs = points.map((p) => p.lng * k);
  const ys = points.map((p) => -p.lat);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX || 1e-6;
  const spanY = Math.max(...ys) - minY || 1e-6;
  const scale = Math.min(box.w / spanX, box.h / spanY);
  const offX = box.x + (box.w - spanX * scale) / 2;
  const offY = box.y + (box.h - spanY * scale) / 2;
  return xs.map((x, i) => ({ x: offX + (x - minX) * scale, y: offY + (ys[i] - minY) * scale }));
}

/** Every nth point, so a long road line stays cheap to draw. */
const thin = <T,>(pts: T[], max = 600) => (pts.length <= max ? pts : pts.filter((_, i) => i % Math.ceil(pts.length / max) === 0 || i === pts.length - 1));

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.trimEnd()}…`;
  return kept;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load(`64px ${SERIF}`),
      document.fonts.load(`600 28px ${SANS}`),
      document.fonts.load(`400 24px ${SANS}`),
    ]);
  } catch {
    // Fall back to the system fonts.
  }
}

export async function drawShareImage(input: ShareImageInput): Promise<Blob> {
  await fontsReady();
  const { width: W, height: H } = SHARE_IMAGE;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas isn't available");

  ctx.fillStyle = EARTH.paper;
  ctx.fillRect(0, 0, W, H);

  // Right: the route.
  const panel = { x: 700, y: 48, w: 452, h: H - 96 };
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 28);
  ctx.fillStyle = PANEL;
  ctx.fill();

  const line = input.route.length > 1 ? thin(input.route) : input.stops;
  const all = [...line, ...input.stops];
  const projected = projectRoute(all, { x: panel.x + 64, y: panel.y + 72, w: panel.w - 128, h: panel.h - 144 });
  const path = projected.slice(0, line.length);
  const dots = projected.slice(line.length);

  if (path.length > 1) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(155, 72, 8, 0.18)";
    ctx.lineWidth = 16;
    ctx.beginPath();
    path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  const loop = isLoop(input.stops);
  dots.forEach((p, i) => {
    const isStart = i === 0;
    const isEnd = i === dots.length - 1 && !loop;
    ctx.beginPath();
    ctx.arc(p.x, p.y, isStart || isEnd ? 13 : 9, 0, Math.PI * 2);
    ctx.fillStyle = isStart ? EARTH.forest : isEnd ? EARTH.clay : EARTH.paper;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = isStart ? EARTH.forest : isEnd ? EARTH.clay : LINE;
    ctx.stroke();
  });

  // Label the start and the end, inside the panel.
  const label = (text: string, p: { x: number; y: number }, color: string) => {
    ctx.font = `600 22px ${SANS}`;
    const name = text.split(",")[0].trim();
    const w = ctx.measureText(name).width;
    const x = Math.min(Math.max(p.x - w / 2, panel.x + 20), panel.x + panel.w - 20 - w);
    const above = p.y - 26 > panel.y + 30;
    const y = above ? p.y - 24 : p.y + 42;
    ctx.fillStyle = "rgba(250, 247, 242, 0.9)";
    roundRect(ctx, x - 8, y - 22, w + 16, 30, 8);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillText(name, x, y);
  };
  if (dots.length) label(input.stops[0].name, dots[0], EARTH.forest);
  if (dots.length > 1 && !loop) label(input.stops[input.stops.length - 1].name, dots[dots.length - 1], EARTH.clay);

  // Left: the words.
  const left = 72;
  const textW = panel.x - left - 56;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = EARTH.amber;
  ctx.font = `700 20px ${SANS}`;
  ctx.fillText("RIDGELOOM  ·  ROAD TRIP", left, 104);

  ctx.fillStyle = INK;
  ctx.font = `64px ${SERIF}`;
  const titleLines = wrap(ctx, input.title, textW, 3);
  let y = 190;
  titleLines.forEach((l) => {
    ctx.fillText(l, left, y);
    y += 72;
  });

  const stats = shareStats({ days: Array(input.days).fill(0), distance_km: input.distanceKm, stops: input.stops });
  if (stats) {
    ctx.font = `600 30px ${SANS}`;
    ctx.fillStyle = INK;
    ctx.fillText(stats, left, y + 20);
    y += 64;
  }

  ctx.font = `400 26px ${SANS}`;
  ctx.fillStyle = MUTED;
  wrap(ctx, routeLine(input.stops, 6), textW, 2).forEach((l) => {
    ctx.fillText(l, left, y + 20);
    y += 38;
  });

  ctx.font = `600 22px ${SANS}`;
  ctx.fillStyle = LINE;
  ctx.fillText("Copy this trip and make it yours →", left, H - 72);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't draw the preview"))), "image/jpeg", 0.88),
  );
}
