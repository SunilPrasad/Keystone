/**
 * Working days and pace (specs: PLT-017, CFG-003; SRS R-4.7).
 * Pure: "today" and the weekly off days are passed in; nothing reads a clock.
 */

/** A calendar date as YYYY-MM-DD in the company's time zone. */
export type IsoDate = string;

/** Day of week as JavaScript numbers it: 0 = Sunday … 6 = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

function parts(date: IsoDate): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

function weekday(y: number, m: number, d: number): Weekday {
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as Weekday;
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Working days from the 1st to `upToDay` (inclusive) of the month of `date`. */
function countWorking(
  y: number,
  m: number,
  upToDay: number,
  weeklyOff: readonly Weekday[],
): number {
  let n = 0;
  for (let d = 1; d <= upToDay; d++) if (!weeklyOff.includes(weekday(y, m, d))) n++;
  return n;
}

/** Working days in the whole month containing `date`. */
export function workingDaysInMonth(date: IsoDate, weeklyOff: readonly Weekday[]): number {
  const [y, m] = parts(date);
  return countWorking(y, m, daysInMonth(y, m), weeklyOff);
}

/** Working days from the 1st of the month up to and including `today`. */
export function workingDaysElapsed(today: IsoDate, weeklyOff: readonly Weekday[]): number {
  const [y, m, d] = parts(today);
  return countWorking(y, m, d, weeklyOff);
}

/** Pace to date = target × working days so far ÷ working days in the month (R-4.7.2). */
export function paceToDate(target: number, today: IsoDate, weeklyOff: readonly Weekday[]): number {
  const total = workingDaysInMonth(today, weeklyOff);
  return total === 0 ? 0 : (target * workingDaysElapsed(today, weeklyOff)) / total;
}
