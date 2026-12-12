/**
 * Money in rupees, Indian style (CFG-002, RNT-OV-005).
 * Full: ₹5,25,000. Short: ₹5.25L, ₹25k, ₹1.2Cr.
 */

/** ₹5,25,000 (negative: −₹22,000). */
export function rupees(amount: number): string {
  const whole = Math.round(amount);
  const sign = whole < 0 ? '−' : '';
  return `${sign}₹${Math.abs(whole).toLocaleString('en-IN')}`;
}

/** ₹5.25L · ₹25k · ₹1.2Cr · ₹900 (negative: −₹22k). */
export function rupeesShort(amount: number): string {
  const whole = Math.round(amount);
  const sign = whole < 0 ? '−' : '';
  const size = Math.abs(whole);
  const trim = (value: number, decimals: number) => value.toFixed(decimals).replace(/\.?0+$/, '');
  if (size >= 1_00_00_000) return `${sign}₹${trim(size / 1_00_00_000, 2)}Cr`;
  if (size >= 1_00_000) return `${sign}₹${trim(size / 1_00_000, 2)}L`;
  if (size >= 1_000) return `${sign}₹${trim(size / 1_000, 1)}k`;
  return `${sign}₹${size}`;
}

/**
 * Reads what a person typed as an amount: 25,000 · 25000 · 25k · 1L · 1.2Cr · ₹40,000.
 * Returns null when it is not an amount.
 */
export function parseRupees(typed: string): number | null {
  const cleaned = typed
    .trim()
    .replace(/[₹,\s]/g, '')
    .toLowerCase();
  const match = /^(\d+(?:\.\d+)?)(k|l|cr)?$/.exec(cleaned);
  if (!match) return null;
  const [, number, suffix] = match;
  const unit =
    suffix === 'k' ? 1_000 : suffix === 'l' ? 1_00_000 : suffix === 'cr' ? 1_00_00_000 : 1;
  return Math.round(Number(number) * unit);
}
