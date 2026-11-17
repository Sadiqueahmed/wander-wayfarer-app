/**
 * Ride to the festival: small labels for convoys (step 1).
 */

/** "1 convoy riding", "3 convoys riding", "2 convoys rode there". */
export function convoyCountLabel(n: number, verb: "riding" | "rode"): string {
  const noun = n === 1 ? "convoy" : "convoys";
  return verb === "riding" ? `${n} ${noun} riding` : `${n} ${noun} rode there`;
}
