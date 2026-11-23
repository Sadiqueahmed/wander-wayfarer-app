/**
 * What a typed number field holds. The text stays as the rider typed it
 * (it can be empty mid-edit); the number is only committed when it's valid.
 */
export function parseNumberField(text: string, opts: { min?: number; decimals?: boolean } = {}): number | null {
  const clean = text.replace(/[,\s₹]/g, '');
  if (clean === '') return null;
  const ok = opts.decimals ? /^\d*\.?\d*$/.test(clean) : /^\d+$/.test(clean);
  if (!ok || clean === '.') return null;
  const n = Number(clean);
  if (!Number.isFinite(n)) return null;
  if (opts.min != null && n < opts.min) return null;
  return n;
}
