import { Pipe, PipeTransform } from '@angular/core';
import { rupees, rupeesShort } from '@keystone/rules';

/** ₹5,25,000 — the one money format of the app (RNT-OV-005). */
@Pipe({ name: 'rupees' })
export class RupeesPipe implements PipeTransform {
  transform(v: number | null | undefined): string {
    return v == null ? '—' : rupees(v);
  }
}

/** ₹5.25L / ₹25k. */
@Pipe({ name: 'rupeesShort' })
export class RupeesShortPipe implements PipeTransform {
  transform(v: number | null | undefined): string {
    return v == null ? '—' : rupeesShort(v);
  }
}

/** 2026-12-05 → 5 Dec 2026. */
@Pipe({ name: 'day' })
export class DayPipe implements PipeTransform {
  transform(v: string | null | undefined): string {
    if (!v) return '—';
    const [y, m, d] = v.slice(0, 10).split('-').map(Number);
    return `${d} ${MONTHS[m - 1]} ${y}`;
  }
}

/** 2026-12-01 → Dec-26, the old app's month label. */
export function monthLabel(v: string | null | undefined): string {
  if (!v) return '—';
  const [y, m] = v.split('-').map(Number);
  return `${MONTHS[m - 1]}-${String(y).slice(2)}`;
}

/** 2026-12-01 → Dec-26. */
@Pipe({ name: 'monthName' })
export class MonthNamePipe implements PipeTransform {
  transform(v: string | null | undefined): string {
    return monthLabel(v);
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 0.384 → 38%; null → —. */
export function percent(v: number | null | undefined, digits = 0): string {
  return v == null ? '—' : `${(v * 100).toFixed(digits)}%`;
}

/** A conversion rate: a percentage, or "8.0×" for leads per posting. */
export function rate(v: number | null | undefined, times = false): string {
  return v == null ? '—' : times ? `${v.toFixed(1)}×` : percent(v);
}

/** A count that may be missing: null → —. */
@Pipe({ name: 'count' })
export class CountPipe implements PipeTransform {
  transform(v: number | null | undefined): string {
    return v == null ? '—' : v.toLocaleString('en-IN');
  }
}
