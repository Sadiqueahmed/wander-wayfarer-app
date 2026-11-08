/**
 * Shrink a photo in the browser before upload: longest side 1600 px, JPEG.
 * Phone photos are often 4–8 MB; this makes them ~200–400 KB, which matters
 * on the patchy networks our hosts and riders use.
 */
import { fitWithin, PHOTO_MAX_SIDE } from "@/lib/listings/host";

export async function resizePhoto(file: File, maxSide = PHOTO_MAX_SIDE, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("That file isn't a photo.");
  // imageOrientation keeps phone photos the right way up.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error("This photo couldn't be read. Try a JPEG or PNG.");
  });
  const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process the photo.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("Your browser couldn't process the photo.");
  return blob;
}
