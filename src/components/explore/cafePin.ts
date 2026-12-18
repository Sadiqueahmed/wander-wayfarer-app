/**
 * The cafe pin on the Explore map (R1.45d): a small round pin with a cup,
 * drawn once on a canvas from lucide's Coffee icon and handed to Mapbox as an
 * image. Same colours as the other pins (amber, river blue for rider-added),
 * a little larger so a cafe is noticed without shouting.
 */
import { EARTH } from "@/lib/palette";

/** lucide-react "coffee" (24×24 viewBox). */
const CUP_PATHS = [
  "M10 2v2",
  "M14 2v2",
  "M6 2v2",
  "M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1",
];

export const CAFE_PIN = { verified: "cafe-pin", community: "cafe-pin-community" } as const;

/** CSS pixels across. */
const SIZE = 26;

function drawPin(fill: string, ratio: number): ImageData | null {
  const px = Math.round(SIZE * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(ratio, ratio);

  // Disc with a paper ring, like the dot pins.
  ctx.beginPath();
  ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 1.5, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = EARTH.paper;
  ctx.stroke();

  // The cup, 14 px, centred.
  const icon = 14;
  ctx.save();
  ctx.translate((SIZE - icon) / 2, (SIZE - icon) / 2 + 0.5);
  ctx.scale(icon / 24, icon / 24);
  ctx.strokeStyle = EARTH.paper;
  ctx.lineWidth = 2.25;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const d of CUP_PATHS) ctx.stroke(new Path2D(d));
  ctx.restore();

  return ctx.getImageData(0, 0, px, px);
}

/** Adds both cafe pin images to the map (once). Returns false where canvas isn't available. */
export function addCafePinImages(map: {
  hasImage: (id: string) => boolean;
  addImage: (id: string, image: ImageData, opts?: { pixelRatio?: number }) => void;
}): boolean {
  const ratio = Math.min(3, Math.max(1, Math.ceil(window.devicePixelRatio || 1)));
  const pins: [string, string][] = [
    [CAFE_PIN.verified, EARTH.amber],
    [CAFE_PIN.community, EARTH.river],
  ];
  for (const [id, fill] of pins) {
    if (map.hasImage(id)) continue;
    const image = drawPin(fill, ratio);
    if (!image) return false;
    map.addImage(id, image, { pixelRatio: ratio });
  }
  return true;
}
