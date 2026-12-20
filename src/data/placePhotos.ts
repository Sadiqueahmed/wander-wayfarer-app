/**
 * Real photos of featured places, sourced from Wikimedia Commons.
 *
 * Every image is CC BY or CC BY-SA, so a visible credit (author + license,
 * linked) is a license condition, not a nicety — render <PhotoCredit /> next
 * to any image taken from here. Files are self-hosted under
 * public/images/places (1024px WebP) so they load from our origin and work
 * offline.
 */
/** Attribution for one photo. Also the shape of destinations.image_credits entries. */
export interface PhotoCreditInfo {
  author: string;
  license: string;
  licenseUrl: string;
  /** Commons file page — the canonical attribution link. */
  sourceUrl: string;
  /**
   * Set when the photo shows the area, not the place itself (a cafe with no
   * photo of its own yet gets the road or valley it sits on), e.g.
   * "Zemithang valley". Shown before the credit and as an "Area photo" chip,
   * so riders never take it for the cafe.
   */
  caption?: string;
}

export interface PlacePhoto extends PhotoCreditInfo {
  src: string;
}

/** destinations.images minus the legacy "/placeholder.svg" stand-in some rows were seeded with. */
export const realImages = (images: string[] | null | undefined): string[] =>
  (images ?? []).filter((src) => src && src !== "/placeholder.svg");

/**
 * The licence value that marks an AI-generated illustration (the NERM page,
 * until real photos arrive). It's never passed off as a photo: the credit
 * line and a chip on the image say "AI illustration".
 */
export const AI_ILLUSTRATION = "AI illustration";

export const isIllustration = (credit: Pick<PhotoCreditInfo, "license"> | null | undefined): boolean => credit?.license === AI_ILLUSTRATION;

/** A photo of the area around a place, not of the place itself (see `caption`). */
export const isAreaPhoto = (credit: PhotoCreditInfo | null | undefined): boolean => !!credit?.caption?.trim();

/**
 * Licences that let a card skip the credit line, because the screen the card
 * opens credits the same photo. CC 4.0 says credit may be given by linking to
 * a place that has it (§3(a)(2)); CC0 needs no credit at all. CC 2.0/3.0 have
 * no such clause and "Used with permission" was given as credit + link, so
 * those keep their line on cards. So do AI illustrations and area photos:
 * their line says what the picture is, not just who took it.
 */
const CARD_CREDIT_OPTIONAL = new Set(["CC0", "CC0 1.0", "CC BY 4.0", "CC BY-SA 4.0"]);

export const creditOptionalOnCard = (photo: PhotoCreditInfo): boolean =>
  CARD_CREDIT_OPTIONAL.has(photo.license.trim()) && !isAreaPhoto(photo);

/** The credit as plain text, e.g. for the full-screen viewer's caption. */
export const creditText = (photo: PhotoCreditInfo) =>
  isIllustration(photo)
    ? "AI illustration, not a real photo"
    : `${isAreaPhoto(photo) ? `${photo.caption!.trim()} · ` : ""}Photo: ${photo.author} · ${photo.license}`;

/** Reads the credit for images[index] from a destinations.image_credits value (untyped jsonb). */
export const creditAt = (credits: unknown, index: number): PhotoCreditInfo | undefined => {
  const c = Array.isArray(credits) ? credits[index] : undefined;
  return c && typeof c === "object" && typeof (c as PhotoCreditInfo).author === "string" && typeof (c as PhotoCreditInfo).sourceUrl === "string"
    ? (c as PhotoCreditInfo)
    : undefined;
};

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;
const BY_SA_4 = { license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" };
const BY_SA_3 = { license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" };
const BY_4 = { license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0" };

/** Keyed by the place name used in the UI. */
/** A place's first real photo with its credit (licence condition for CC photos), or null. */
export function placeImage(p: { name: string; images: string[] | null; image_credits: unknown }) {
  const images = realImages(p.images);
  if (images.length === 0) return null;
  const idx = p.images?.indexOf(images[0]) ?? 0;
  return { src: images[0], alt: p.name, credit: creditAt(p.image_credits, idx) };
}

export const PLACE_PHOTOS: Record<string, PlacePhoto> = {
  Shillong: { src: "/images/places/shillong.webp", author: "Prasanta Kr Dutta", ...BY_SA_4, sourceUrl: commons("Elephant_Falls_II,_Shillong.jpg") },
  "Kaziranga National Park": { src: "/images/places/kaziranga.webp", author: "Diganta Talukdar", ...BY_SA_4, sourceUrl: commons("Beauty_of_Kaziranga_National_Park.jpg") },
  Tawang: { src: "/images/places/tawang.webp", author: "Kthatapalli", ...BY_SA_4, sourceUrl: commons("The_buddist_monastry.jpg") },
  "Majuli Island": { src: "/images/places/majuli.webp", author: "Dhrubazaan Photography", ...BY_SA_4, sourceUrl: commons("Doriya_River_of_Majuli.jpg") },
  Darjeeling: { src: "/images/places/darjeeling.webp", author: "DaLoetz", ...BY_4, sourceUrl: commons("Kanchenjunga_above_roofs_of_Darjeeling_1.jpg") },
  Kohima: { src: "/images/places/kohima.webp", author: "PP Yoonus", ...BY_SA_3, sourceUrl: commons("Cemetery_with_kohima.jpeg") },
  "Ziro Valley": { src: "/images/places/ziro.webp", author: "Arunachal2007", ...BY_SA_4, sourceUrl: commons("A_cross_section_of_luch_green_valley_of_Ziro.jpg") },
  Mawlynnong: { src: "/images/places/mawlynnong.webp", author: "Madhumita Das", ...BY_SA_4, sourceUrl: commons("Mawlynnong_-_Cleanest_village_of_Asia.jpg") },
  Dirang: { src: "/images/places/dirang.webp", author: "Itrajib", ...BY_SA_4, sourceUrl: commons("Dirang_Valley.jpg") },
  Mokokchung: { src: "/images/places/mokokchung.webp", author: "Rocktim2019", ...BY_SA_3, sourceUrl: commons("Mokokchung_town.jpg") },
  Cherrapunji: { src: "/images/places/cherrapunji.webp", author: "Vikramjit Kakati", ...BY_SA_4, sourceUrl: commons("NohKaLikai_Falls_V2_Wiki.jpg") },
  Bomdila: { src: "/images/places/bomdila.webp", author: "TassoRija", ...BY_SA_4, sourceUrl: commons("Bomdila.jpg") },
};
