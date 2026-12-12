/**
 * Working days and pace (specs: PLT-017, CFG-003; SRS R-4.7).
 * Pure: "today" and the weekly off days are passed in; nothing reads a clock.
 */

/** A calendar date as YYYY-MM-DD in the company's time zone. */
export type IsoDate = string;

/** Day of week as JavaScript numbers it: 0 = Sunday … 6 = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

function parts(date: IsoDate): [number, number, number] {
  const [year, month, day] = date.split('-').map(Number);
  return [year, month, day];
}

function weekday(year: number, month: number, day: number): Weekday {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() as Weekday;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Working days from the 1st to `upToDay` (inclusive) of the month of `date`. */
function countWorking(
  year: number,
  month: number,
  upToDay: number,
  weeklyOff: readonly Weekday[],
): number {
  let count = 0;
  for (let day = 1; day <= upToDay; day++) {
    if (!weeklyOff.includes(weekday(year, month, day))) count++;
  }
  return count;
}

/** Working days in the whole month containing `date`. */
export function workingDaysInMonth(date: IsoDate, weeklyOff: readonly Weekday[]): number {
  const [year, month] = parts(date);
  return countWorking(year, month, daysInMonth(year, month), weeklyOff);
}

/** Working days from the 1st of the month up to and including `today`. */
export function workingDaysElapsed(today: IsoDate, weeklyOff: readonly Weekday[]): number {
  const [year, month, day] = parts(today);
  return countWorking(year, month, day, weeklyOff);
}

/** Pace to date = target × working days so far ÷ working days in the month (R-4.7.2). */
export function paceToDate(target: number, today: IsoDate, weeklyOff: readonly Weekday[]): number {
  const total = workingDaysInMonth(today, weeklyOff);
  return total === 0 ? 0 : (target * workingDaysElapsed(today, weeklyOff)) / total;
}

/** Working days from `from` to `to` inclusive (same month), skipping the weekly off days. */
function workingBetween(from: IsoDate, to: IsoDate, weeklyOff: readonly number[]): number {
  let count = 0;
  for (let time = Date.parse(from); time <= Date.parse(to); time += 86_400_000) {
    if (!weeklyOff.includes(new Date(time).getUTCDay())) count++;
  }
  return count;
}

/**
 * How much of a person's month has gone, by working days (old app scPace): for the running
 * month, working days from their first day in the month to today ÷ their working days in the
 * month; 1 for a past month, 0 for a future one. `from` / `to` are their joining and leaving dates.
 */
export function paceFraction(
  month: IsoDate,
  today: IsoDate,
  weeklyOff: readonly number[],
  from: IsoDate | null = null,
  to: IsoDate | null = null,
): number {
  const first = `${month.slice(0, 7)}-01`;
  const [year, monthNumber] = parts(first);
  const last = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
  if (today > last) return 1;
  if (today < first) return 0;
  const start = from && from > first ? from : first;
  const end = to && to < last ? to : last;
  if (start > end) return 0;
  const workingInMonth = workingBetween(start, end, weeklyOff);
  const upTo = today < end ? today : end;
  return workingInMonth && upTo >= start
    ? workingBetween(start, upTo, weeklyOff) / workingInMonth
    : 0;
}
