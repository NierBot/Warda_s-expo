/**
 * Money helpers. Everything is stored as integer millimes (1 MAD = 1000 millimes),
 * so sums never accumulate IEEE-754 drift. Only the rounding step of a division
 * (price × qty ÷ packSize) touches floating point, and it always returns an integer.
 */
export const MILLIMES = 1000;

/** "12,5" / "12.5" / "12" → 12500. Returns null for empty, negative or malformed input. */
export function parseMad(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * MILLIMES);
}

export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return parseFloat(s);
}

export function parseIntStrict(input: string): number | null {
  const s = input.trim();
  return /^\d+$/.test(s) ? parseInt(s, 10) : null;
}

/** Integer millimes → "1,350" (decimals=0) or "12.50" (decimals=2). Always Western digits. */
export function formatMad(millimes: number, decimals = 0, plus = false): string {
  const neg = millimes < 0;
  const abs = Math.abs(millimes);
  const factor = Math.pow(10, decimals);
  const scaled = Math.round((abs / MILLIMES) * factor);
  const whole = Math.floor(scaled / factor);
  const frac = scaled % factor;
  const wholeStr = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const body = decimals > 0 ? `${wholeStr}.${String(frac).padStart(decimals, '0')}` : wholeStr;
  if (neg && scaled !== 0) return `-${body}`;
  return plus && scaled !== 0 ? `+${body}` : body;
}

/** Two decimals only when needed: 12500 → "12.50", 12000 → "12". */
export function formatMadCompact(millimes: number, plus = false): string {
  return formatMad(millimes, millimes % MILLIMES === 0 ? 0 : 2, plus);
}

/** Millimes → editable string for a text input ("12.5"). */
export function madToInput(millimes: number): string {
  if (millimes === 0) return '';
  return (millimes / MILLIMES).toFixed(3).replace(/\.?0+$/, '');
}
