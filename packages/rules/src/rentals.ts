/**
 * Rentals rules used by the screens (specs 11 and 13). Pure functions.
 */
import { IsoDate, Weekday, workingDaysElapsed, workingDaysInMonth } from './calendar';

export type Zone = 'poor' | 'needs_improvement' | 'good' | 'excellent';

/** Zone names on screen (RNT-TGT-005; four zones, D-032). */
export const ZONE_LABEL: Record<Zone, string> = {
  poor: 'Poor',
  needs_improvement: 'Needs improvement',
  good: 'Good',
  excellent: 'Excellent',
};

/** Working days left after today in today's month (today not counted). */
export function workingDaysLeft(today: IsoDate, weeklyOff: readonly Weekday[]): number {
  return workingDaysInMonth(today, weeklyOff) - workingDaysElapsed(today, weeklyOff);
}

/** Still needed this month and about how many deals that is (RNT-TGT-007). */
export function stillNeeded(
  target: number,
  brokerage: number,
  netPerDeal: number,
): { amount: number; deals: number } {
  const amount = Math.max(0, target - brokerage);
  return { amount, deals: netPerDeal > 0 ? Math.ceil(amount / netPerDeal) : 0 };
}

/** Net = round(gross × share) (RNT-DEAL-002). */
export function netOf(gross: number, share: number): number {
  return Math.round(gross * share);
}

export interface DealDates {
  status: 'open' | 'collected';
  moveIn: IsoDate | null;
  maintenanceDone: IsoDate | null;
  paperworkDone: IsoDate | null;
}

/** An Open deal is delayed when move-in has passed, or is within `readyDays` with
 *  maintenance or paperwork not done (RNT-DEAL-005). */
export function isDelayed(deal: DealDates, today: IsoDate, readyDays: number): boolean {
  if (deal.status !== 'open' || !deal.moveIn) return false;
  if (deal.moveIn < today) return true;
  const daysAway = (Date.parse(deal.moveIn) - Date.parse(today)) / 86_400_000;
  return daysAway <= readyDays && (!deal.maintenanceDone || !deal.paperworkDone);
}

/** The months of the financial year containing `month`, from its start up to `upTo` (both YYYY-MM-01). */
export function financialYearMonths(
  month: IsoDate,
  fyStartMonth: number,
  upTo: IsoDate,
): IsoDate[] {
  const [year, monthNumber] = month.split('-').map(Number);
  const startYear = monthNumber >= fyStartMonth ? year : year - 1;
  const months: IsoDate[] = [];
  for (let i = 0; i < 12; i++) {
    const nthMonth = ((fyStartMonth - 1 + i) % 12) + 1;
    const nthYear = startYear + Math.floor((fyStartMonth - 1 + i) / 12);
    const first = `${nthYear}-${String(nthMonth).padStart(2, '0')}-01`;
    if (first > upTo) break;
    months.push(first);
  }
  return months;
}

/** The dates a person is on the roster: joined, and left (null while still on it). */
export interface RosterDates {
  joinedOn: IsoDate;
  leftOn: IsoDate | null;
}

/** The first and last day of the month containing `day`. */
export function monthBounds(day: IsoDate): { first: IsoDate; last: IsoDate } {
  const [year, monthNumber] = day.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const month = `${year}-${String(monthNumber).padStart(2, '0')}`;
  return { first: `${month}-01`, last: `${month}-${String(lastDay).padStart(2, '0')}` };
}

/** On the roster on that day (RNT-OV-004). */
export function isOnRosterOn(person: RosterDates, day: IsoDate): boolean {
  return person.joinedOn <= day && (!person.leftOn || person.leftOn >= day);
}

/** On the roster for at least one day of the month containing `day` (RNT-OV-005). */
export function isOnRosterInMonth(person: RosterDates, day: IsoDate): boolean {
  const { first, last } = monthBounds(day);
  return person.joinedOn <= last && (!person.leftOn || person.leftOn >= first);
}

/** The month's deal totals on the Deals tab (RNT-DEAL-008). */
export interface DealTotals {
  count: number;
  net: number;
  collected: number;
  /** Net still to collect. */
  open: number;
  delayed: number;
}

export function dealTotals(
  deals: readonly (DealDates & { net: number })[],
  today: IsoDate,
  readyDays: number,
): DealTotals {
  const net = deals.reduce((total, d) => total + d.net, 0);
  const collected = deals
    .filter((d) => d.status === 'collected')
    .reduce((total, d) => total + d.net, 0);
  return {
    count: deals.length,
    net,
    collected,
    open: net - collected,
    delayed: deals.filter((d) => isDelayed(d, today, readyDays)).length,
  };
}
