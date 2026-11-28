import type { BaseUnit, InputUnit } from './types';

export const INPUT_UNITS: InputUnit[] = ['g', 'kg', 'ml', 'L', 'pcs'];
const FACTOR: Record<InputUnit, number> = { g: 1, kg: 1000, ml: 1, L: 1000, pcs: 1 };
const BASE: Record<InputUnit, BaseUnit> = { g: 'g', kg: 'g', ml: 'ml', L: 'ml', pcs: 'pcs' };

export const toBase = (value: number, unit: InputUnit) => ({ qty: Math.round(value * FACTOR[unit]), unit: BASE[unit] });
export const fromBase = (qty: number, unit: InputUnit) => qty / FACTOR[unit];

/** Pick the friendliest unit to show a stored base quantity in (e.g. 5000 g → 5 kg). */
export function bestInputUnit(base: BaseUnit, ...qtys: number[]): InputUnit {
  if (base === 'pcs') return 'pcs';
  const big = base === 'g' ? 'kg' : 'L';
  const nonZero = qtys.filter((q) => q > 0);
  return nonZero.length > 0 && nonZero.every((q) => q % 1000 === 0) ? big : base;
}

/** "2.1 kg", "850 g", "62 pcs" – label comes from the i18n unit label function. */
export function formatQty(qty: number, base: BaseUnit, label: (u: BaseUnit | 'kg' | 'L') => string): string {
  const neg = qty < 0 ? '-' : '';
  const abs = Math.abs(qty);
  if (base !== 'pcs' && abs >= 1000) {
    const v = Math.round(abs / 10) / 100;
    return `${neg}${v} ${label(base === 'g' ? 'kg' : 'L')}`;
  }
  return `${neg}${abs} ${label(base)}`;
}
