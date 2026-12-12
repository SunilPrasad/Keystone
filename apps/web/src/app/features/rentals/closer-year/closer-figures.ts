/**
 * A closer's own month figures from what the database returns (spec 17): their Target level,
 * the deals that count to them, what is collected, and the same for every month of the year
 * (RNT-HOME-004, RNT-HOME-006, RNT-HOME-007). Formulas come from @keystone/rules.
 */
import { CloserMonthFigures } from '@keystone/rules';
import { IncentiveMonth, IncentivePerson } from '../../../data/incentive.repository';
import { Deal } from '../../../data/rentals.repository';

/** One month of the year as loaded: everyone's incentive figures, and the deals the viewer reads. */
export interface LoadedMonth {
  month: string;
  incentive: IncentiveMonth | null;
  /** null for a month not started (no deals to read). */
  deals: readonly Deal[] | null;
}

/** The person's Target level: Target multiple × their fixed pay, or × Pod Pay for a manager. */
export function closerTarget(person: IncentivePerson): number {
  const isRevenue = person.kind === 'pod' || person.kind === 'revenue';
  if (!isRevenue || !person.base || !person.revenuePlan) return 0;
  return person.revenuePlan.multiples.target * person.base;
}

/** Collected and still to collect on the deals counted to the person; null when the viewer
 *  cannot read every one of them. A manager's deals are the pod's. */
export function collectedOf(
  person: IncentivePerson,
  deals: readonly Deal[],
): { collected: number; waiting: number } | null {
  const isPod = person.kind === 'pod';
  const counted = isPod ? person.podDeals : person.deals;
  const own = isPod ? deals : deals.filter((deal) => deal.closerId === person.rosterId);
  if (counted === null || own.length !== counted) return null;
  const total = own.reduce((sum, deal) => sum + deal.net, 0);
  const collected = own.filter((deal) => deal.collectedOn).reduce((sum, deal) => sum + deal.net, 0);
  return { collected, waiting: total - collected };
}

export function closerMonthFigures(
  person: IncentivePerson,
  month: string,
  deals: readonly Deal[] | null,
): CloserMonthFigures {
  return {
    month,
    target: closerTarget(person),
    booked: person.value,
    collected: deals ? (collectedOf(person, deals)?.collected ?? null) : null,
    deals: person.kind === 'pod' ? person.podDeals : person.deals,
    fixed: person.fixed,
  };
}

/** The person's months, from the first month they are on the roster. */
export function personYear(year: readonly LoadedMonth[], rosterId: string): CloserMonthFigures[] {
  return year.flatMap((loaded) => {
    const person = loaded.incentive?.people.find((p) => p.rosterId === rosterId);
    return person ? [closerMonthFigures(person, loaded.month, loaded.deals)] : [];
  });
}
