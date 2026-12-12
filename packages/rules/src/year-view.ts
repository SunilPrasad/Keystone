/**
 * The team's year on Rentals Home (RNT-TGT-006, RNT-TGT-007; old app renderHome, kept 1:1).
 * Pure: the months, today and the weekly off days are passed in.
 */
import { IsoDate, Weekday, workingDaysElapsed, workingDaysInMonth } from './calendar';

export interface MonthFigures {
  /** YYYY-MM-01 */
  month: IsoDate;
  brokerage: number;
  target: number;
  /** Deals or typed history exist for the month. */
  hasData: boolean;
}

export interface YearView {
  /** Index of the chosen month in the year. */
  chosen: number;
  isRunning: boolean;
  /** Month to date (running month) or the whole month (a past month). */
  month: {
    label: 'MTD' | 'Month';
    target: number;
    done: number;
    workingDone: number;
    workingTotal: number;
  };
  /** Till the chosen month: earlier months in full, the running month to date. */
  tillDate: { target: number; done: number; from: IsoDate; to: IsoDate; runningToDate: boolean };
  /** Closed months only (before the running month, up to the chosen month). */
  closed: { brokerage: number; target: number; through: IsoDate | null };
  fyTarget: number;
  /** Months still to go, the running month included. */
  remaining: number;
  /** Average of the last three closed months with data. */
  runRate: number;
  runRateMonths: number;
  requiredRunRate: number;
  fyLanding: number;
  cumulative: { actual: (number | null)[]; target: number[] };
}

export function yearView(
  months: readonly MonthFigures[],
  chosen: IsoDate,
  today: IsoDate,
  weeklyOff: readonly Weekday[],
): YearView {
  const running = `${today.slice(0, 7)}-01`;
  const mi = Math.max(
    0,
    months.findIndex((m) => m.month === chosen),
  );
  let closedIdx = -1;
  months.forEach((m, i) => {
    if (m.month < running) closedIdx = i;
  });

  const cumActual: (number | null)[] = [];
  const cumTarget: number[] = [];
  let cA = 0,
    cT = 0,
    ytdA = 0,
    ytdT = 0;
  months.forEach((m, i) => {
    cT += m.target;
    cumTarget.push(cT);
    if (i <= mi) {
      cA += m.brokerage;
      cumActual.push(cA);
      if (i <= closedIdx) {
        ytdA += m.brokerage;
        ytdT += m.target;
      }
    } else cumActual.push(null);
  });

  const closedAll = months.slice(0, closedIdx + 1);
  const ytdActualAll = closedAll.reduce((t, m) => t + m.brokerage, 0);
  const last3 = closedAll.filter((m) => m.hasData).slice(-3);
  const runRate = last3.length ? last3.reduce((t, m) => t + m.brokerage, 0) / last3.length : 0;
  const remaining = months.length - 1 - closedIdx;
  const fyTarget = cT;

  const m = months[mi];
  const isRunning = m.month === running;
  const day = isRunning ? today : lastDay(m.month);
  const workingDone = workingDaysElapsed(day, weeklyOff);
  const workingTotal = workingDaysInMonth(m.month, weeklyOff);
  const monthTarget =
    isRunning && workingTotal ? (m.target * workingDone) / workingTotal : m.target;

  const upTo = months.slice(0, mi + 1);
  const tillTarget = upTo.reduce((t, x) => t + x.target, 0) - m.target + monthTarget;

  return {
    chosen: mi,
    isRunning,
    month: {
      label: isRunning ? 'MTD' : 'Month',
      target: monthTarget,
      done: m.brokerage,
      workingDone,
      workingTotal,
    },
    tillDate: {
      target: tillTarget,
      done: upTo.reduce((t, x) => t + x.brokerage, 0),
      from: months[0].month,
      to: m.month,
      runningToDate: isRunning,
    },
    closed: {
      brokerage: ytdA,
      target: ytdT,
      through: closedIdx >= 0 ? months[Math.min(closedIdx, mi)].month : null,
    },
    fyTarget,
    remaining,
    runRate,
    runRateMonths: last3.length,
    requiredRunRate: remaining > 0 ? (fyTarget - ytdActualAll) / remaining : 0,
    fyLanding: ytdActualAll + runRate * remaining,
    cumulative: { actual: cumActual, target: cumTarget },
  };
}

function lastDay(month: IsoDate): IsoDate {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month.slice(0, 8)}${String(d).padStart(2, '0')}`;
}

/** The team against the finance budget (RNT-TGT-007), for admins who may see the budget. */
export interface BudgetComparison {
  /** The chosen month's budget. */
  monthBudget: number;
  /** Closed months (before the running month): brokerage and budget. */
  closedBrokerage: number;
  closedBudget: number;
  /** The whole financial year's budget. */
  fyBudget: number;
}

export function budgetComparison(
  months: readonly { month: IsoDate; brokerage: number }[],
  budgetByMonth: ReadonlyMap<IsoDate, number>,
  chosen: IsoDate,
  runningMonth: IsoDate,
): BudgetComparison {
  const budgetOf = (month: IsoDate) => budgetByMonth.get(month) ?? 0;
  const closed = months.filter((m) => m.month < runningMonth);
  return {
    monthBudget: budgetOf(chosen),
    closedBrokerage: closed.reduce((total, m) => total + m.brokerage, 0),
    closedBudget: closed.reduce((total, m) => total + budgetOf(m.month), 0),
    fyBudget: months.reduce((total, m) => total + budgetOf(m.month), 0),
  };
}
