/**
 * Money in rupees, Indian style (CFG-002, RNT-OV-005).
 * Full: ₹5,25,000. Short: ₹5.25L, ₹25k, ₹1.2Cr.
 */

/** ₹5,25,000 (negative: −₹22,000). */
export function rupees(amount: number): string {
  const n = Math.round(amount);
  const sign = n < 0 ? '−' : '';
  return `${sign}₹${Math.abs(n).toLocaleString('en-IN')}`;
}

/** ₹5.25L · ₹25k · ₹1.2Cr · ₹900 (negative: −₹22k). */
export function rupeesShort(amount: number): string {
  const n = Math.round(amount);
  const sign = n < 0 ? '−' : '';
  const a = Math.abs(n);
  const trim = (x: number, d: number) => x.toFixed(d).replace(/\.?0+$/, '');
  if (a >= 1_00_00_000) return `${sign}₹${trim(a / 1_00_00_000, 2)}Cr`;
  if (a >= 1_00_000) return `${sign}₹${trim(a / 1_00_000, 2)}L`;
  if (a >= 1_000) return `${sign}₹${trim(a / 1_000, 1)}k`;
  return `${sign}₹${a}`;
}

/**
 * Reads what a person typed as an amount: 25,000 · 25000 · 25k · 1L · 1.2Cr · ₹40,000.
 * Returns null when it is not an amount.
 */
export function parseRupees(typed: string): number | null {
  const t = typed
    .trim()
    .replace(/[₹,\s]/g, '')
    .toLowerCase();
  const m = /^(\d+(?:\.\d+)?)(k|l|cr)?$/.exec(t);
  if (!m) return null;
  const unit = m[2] === 'k' ? 1_000 : m[2] === 'l' ? 1_00_000 : m[2] === 'cr' ? 1_00_00_000 : 1;
  return Math.round(Number(m[1]) * unit);
}
