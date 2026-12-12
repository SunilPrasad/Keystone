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
  const runningMonth = `${today.slice(0, 7)}-01`;
  const chosenIndex = Math.max(
    0,
    months.findIndex((m) => m.month === chosen),
  );
  /** The last month before the running one; -1 when none is closed yet. */
  const closedIndex = months.filter((m) => m.month < runningMonth).length - 1;
  const closedMonths = months.slice(0, closedIndex + 1);
  const closedUpToChosen = months.slice(0, Math.min(closedIndex, chosenIndex) + 1);
  const upToChosen = months.slice(0, chosenIndex + 1);
  const fyTarget = totalOf(months, 'target');
  const closedBrokerage = totalOf(closedMonths, 'brokerage');
  const lastThree = closedMonths.filter((m) => m.hasData).slice(-3);
  const runRate = lastThree.length ? totalOf(lastThree, 'brokerage') / lastThree.length : 0;
  const remaining = months.length - 1 - closedIndex;

  const chosenMonth = months[chosenIndex];
  const isRunning = chosenMonth.month === runningMonth;
  const monthToDate = monthFigure(
    chosenMonth,
    isRunning ? today : lastDay(chosenMonth.month),
    isRunning,
    weeklyOff,
  );

  return {
    chosen: chosenIndex,
    isRunning,
    month: { label: isRunning ? 'MTD' : 'Month', done: chosenMonth.brokerage, ...monthToDate },
    tillDate: {
      target: totalOf(upToChosen, 'target') - chosenMonth.target + monthToDate.target,
      done: totalOf(upToChosen, 'brokerage'),
      from: months[0].month,
      to: chosenMonth.month,
      runningToDate: isRunning,
    },
    closed: {
      brokerage: totalOf(closedUpToChosen, 'brokerage'),
      target: totalOf(closedUpToChosen, 'target'),
      through: closedIndex >= 0 ? months[Math.min(closedIndex, chosenIndex)].month : null,
    },
    fyTarget,
    remaining,
    runRate,
    runRateMonths: lastThree.length,
    requiredRunRate: remaining > 0 ? (fyTarget - closedBrokerage) / remaining : 0,
    fyLanding: closedBrokerage + runRate * remaining,
    cumulative: cumulativeLines(months, chosenIndex),
  };
}

function totalOf(months: readonly MonthFigures[], figure: 'target' | 'brokerage'): number {
  return months.reduce((total, m) => total + m[figure], 0);
}

/** The month's target to date (running month: by working days gone) and its working days. */
function monthFigure(
  month: MonthFigures,
  upToDay: IsoDate,
  isRunning: boolean,
  weeklyOff: readonly Weekday[],
) {
  const workingDone = workingDaysElapsed(upToDay, weeklyOff);
  const workingTotal = workingDaysInMonth(month.month, weeklyOff);
  const target =
    isRunning && workingTotal ? (month.target * workingDone) / workingTotal : month.target;
  return { target, workingDone, workingTotal };
}

/** Cumulative target for the whole year; cumulative brokerage up to the chosen month. */
function cumulativeLines(months: readonly MonthFigures[], chosenIndex: number) {
  let targetSoFar = 0;
  let brokerageSoFar = 0;
  const target: number[] = [];
  const actual: (number | null)[] = [];
  months.forEach((m, index) => {
    targetSoFar += m.target;
    target.push(targetSoFar);
    if (index <= chosenIndex) {
      brokerageSoFar += m.brokerage;
      actual.push(brokerageSoFar);
    } else actual.push(null);
  });
  return { actual, target };
}

function lastDay(month: IsoDate): IsoDate {
  const [year, monthNumber] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return `${month.slice(0, 8)}${String(days).padStart(2, '0')}`;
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
