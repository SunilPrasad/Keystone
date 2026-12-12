/**
 * A closer's year (spec 17, RNT-HOME-004, RNT-HOME-006, RNT-HOME-007; old app se_home/pace.js):
 * their own target and booked brokerage by month, from the month they joined to the year's
 * end, what each month still needs, and the month table. Figures only.
 */
import { IsoDate } from './calendar';

export interface CloserMonthFigures {
  /** YYYY-MM-01 */
  month: IsoDate;
  /** The person's Target level for the month in ₹ (0 with none). */
  target: number;
  /** Own net brokerage (a manager: the pod's); null when not known (before deal logging). */
  booked: number | null;
  /** Net collected on the deals counted; null when not known. */
  collected: number | null;
  deals: number | null;
  /** Their fixed pay for the month, when the viewer may see it. */
  fixed: number | null;
}

export interface NeededPerMonth {
  fyTarget: number;
  /** Booked so far this year, the running month included. */
  booked: number;
  /** Months after the running one. */
  monthsLeft: number;
  /** (FY target − booked so far) ÷ months left; null when no month is left. */
  perMonth: number | null;
}

/** RNT-HOME-004: what each month after this one must bring to reach the year's target. */
export function neededPerMonth(
  months: readonly CloserMonthFigures[],
  runningMonth: IsoDate,
): NeededPerMonth {
  const fyTarget = months.reduce((total, m) => total + m.target, 0);
  const booked = months
    .filter((m) => m.month <= runningMonth)
    .reduce((total, m) => total + (m.booked ?? 0), 0);
  const monthsLeft = months.filter((m) => m.month > runningMonth).length;
  return {
    fyTarget,
    booked,
    monthsLeft,
    perMonth: monthsLeft ? (fyTarget - booked) / monthsLeft : null,
  };
}

export interface CloserMonthRow extends CloserMonthFigures {
  /** A month not started shows only its fixed and target. */
  isFuture: boolean;
  /** booked − target; null for a future month or when booked is not known. */
  variance: number | null;
  percentOfTarget: number | null;
}

/** RNT-HOME-007: one row per month; a future month shows only its fixed and target. */
export function closerMonthRows(
  months: readonly CloserMonthFigures[],
  runningMonth: IsoDate,
): CloserMonthRow[] {
  return months.map((m) => {
    const isFuture = m.month > runningMonth;
    if (isFuture) {
      return {
        ...m,
        booked: null,
        collected: null,
        deals: null,
        isFuture,
        variance: null,
        percentOfTarget: null,
      };
    }
    const isKnown = m.booked !== null;
    return {
      ...m,
      isFuture,
      variance: isKnown ? m.booked! - m.target : null,
      percentOfTarget: isKnown && m.target > 0 ? Math.round((m.booked! / m.target) * 100) : null,
    };
  });
}

export interface CloserYearTotals {
  target: number;
  booked: number;
  collected: number;
  deals: number;
  /** booked − target. */
  variance: number;
  percentOfTarget: number | null;
}

/** The year so far: started months only, so a total never mixes in a month not yet begun. */
export function closerYearTotals(rows: readonly CloserMonthRow[]): CloserYearTotals {
  const started = rows.filter((row) => !row.isFuture);
  const sum = (pick: (row: CloserMonthRow) => number | null) =>
    started.reduce((total, row) => total + (pick(row) ?? 0), 0);
  const target = sum((row) => row.target);
  const booked = sum((row) => row.booked);
  return {
    target,
    booked,
    collected: sum((row) => row.collected),
    deals: sum((row) => row.deals),
    variance: booked - target,
    percentOfTarget: target > 0 ? Math.round((booked / target) * 100) : null,
  };
}
