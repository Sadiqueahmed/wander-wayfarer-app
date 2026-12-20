/**
 * jsPDF's built-in fonts (Helvetica, Times, Courier) only cover a basic
 * Western character set. Anything outside it breaks the PDF:
 *   "📋 Trip Details" → "Ø=ÜË T r i p …" (the whole line falls back to UTF-16)
 *   "₹45,000"         → "¹45,000"
 *   "Kohima – Dzükou" → "Kohima  Dzükou" (en dash dropped)
 * pdfSafe() maps those characters to ones the fonts can draw.
 */
import type { jsPDF } from "jspdf";

const EMOJI =
  /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}\u{1F1E6}-\u{1F1FF}]|\u{FE0F}|\u{200D}|\u{20E3}/gu;

export function pdfSafe(text: string): string {
  return text
    .replace(/₹\s?/g, "Rs. ")
    .replace(EMOJI, "")
    .replace(/[–—−]/g, "-") // en / em dash, minus
    .replace(/[─-╿]/g, "-") // box-drawing lines
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”‟]/g, '"')
    .replace(/…/g, "...")
    .replace(/≈\s?/g, "~") // "≈ ₹105" (toll estimates)
    .replace(/[•·]/g, "-") // bullets
    .replace(/[←-⇿]/g, "->") // arrows
    .replace(/\u00A0/g, " ") // non-breaking space
    .replace(/^[ \t]+/, "") // emoji removal can leave leading spaces
    .replace(/[ \t]{3,}/g, "  ");
}

/**
 * Route every string this document draws or measures through pdfSafe(), so
 * no call site can bring the bug back.
 */
export function withSafeText<T extends jsPDF>(pdf: T): T {
  const text = pdf.text.bind(pdf);
  const split = pdf.splitTextToSize.bind(pdf);
  const width = pdf.getTextWidth.bind(pdf);
  const clean = (t: string | string[]) => (Array.isArray(t) ? t.map(pdfSafe) : pdfSafe(t));
  pdf.text = ((t: string | string[], ...rest: unknown[]) =>
    (text as (...a: unknown[]) => T)(clean(t), ...rest)) as T["text"];
  pdf.splitTextToSize = ((t: string, ...rest: unknown[]) =>
    (split as (...a: unknown[]) => string[])(pdfSafe(t), ...rest)) as T["splitTextToSize"];
  pdf.getTextWidth = ((t: string) => width(pdfSafe(t))) as T["getTextWidth"];
  return pdf;
}

/**
 * Create a new PDF document with safe text. jsPDF (~130 KB gzipped) is
 * loaded on first use, so pages with an export button don't download it
 * until someone actually exports.
 */
export async function createSafePdf(): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import("jspdf");
  return withSafeText(new JsPDF());
}
