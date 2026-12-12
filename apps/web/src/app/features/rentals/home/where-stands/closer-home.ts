/**
 * The figures behind a closer's "Do next" line and Money block (spec 17, SRS §3.4 parts 1 and
 * 3), from the person's month and the deals the viewer can read. Rules come from
 * @keystone/rules; this file only gathers their inputs.
 */
import {
  closerPlan,
  closerStanding,
  CloserStanding,
  doNext,
  DoNext,
  MoneyPace,
  moneyPace,
  nextRevenueStep,
  revenueLevels,
} from '@keystone/rules';
import { IncentivePerson } from '../../../../data/incentive.repository';
import { Deal } from '../../../../data/rentals.repository';

export interface CloserMonthInput {
  person: IncentivePerson;
  /** The person's Target level in ₹ (0 with none). */
  target: number;
  fraction: number;
  isRunningMonth: boolean;
  netPerDeal: number;
  benchmarks: Parameters<typeof closerPlan>[2];
  minimums: { activeOffers: number; hotProspects: number };
  /** The month's deals the viewer can read. */
  deals: readonly Deal[];
}

export interface CloserMoney extends MoneyPace {
  /** Collected and still to collect; null when the viewer cannot read every deal counted. */
  collected: { collected: number; waiting: number } | null;
}

/** The six figures of "Where X stands", against the plan from the person's own Target level. */
export function closerStandingOf(input: CloserMonthInput): CloserStanding {
  const { person, target } = input;
  const plan = closerPlan(target, input.netPerDeal, input.benchmarks, person.depthGate);
  return closerStanding({
    counts: person.counts,
    plan: target ? plan : { visited: 0, offers: 0, deals: 0 },
    depthGate: person.depthGate,
    minimums: input.minimums,
    deals: person.deals,
    fraction: input.fraction,
  });
}

export function closerDoNext(input: CloserMonthInput, standing: CloserStanding): DoNext {
  const { person } = input;
  const isRevenue = (person.kind === 'pod' || person.kind === 'revenue') && !!person.revenuePlan;
  const levels = isRevenue && person.base ? revenueLevels(person.base, person.revenuePlan!) : null;
  return doNext({
    isRunningMonth: input.isRunningMonth,
    visits: standing.visited,
    offers: standing.offers,
    deals: standing.deals,
    hotProspects: standing.hotProspects,
    activeOffers: standing.activeOffers,
    depth: { value: standing.depth.value, gate: standing.depth.gate },
    nextStep:
      levels && person.value !== null
        ? nextRevenueStep(
            person.value,
            levels,
            person.revenuePlan!,
            person.kind === 'pod' ? person.managers : 1,
          )
        : null,
  });
}

export function closerMoney(input: CloserMonthInput): CloserMoney | null {
  const { person, target } = input;
  if (!target || person.value === null) return null;
  const isPod = person.kind === 'pod';
  const own = isPod ? input.deals : input.deals.filter((d) => d.closerId === person.rosterId);
  const counted = isPod ? person.podDeals : person.deals;
  const averageDeal = counted ? person.value / counted : input.netPerDeal;
  const collectedSum = own.filter((d) => d.collectedOn).reduce((sum, d) => sum + d.net, 0);
  const total = own.reduce((sum, d) => sum + d.net, 0);
  return {
    ...moneyPace(target, person.value, input.fraction, averageDeal),
    collected:
      counted !== null && own.length === counted
        ? { collected: collectedSum, waiting: total - collectedSum }
        : null,
  };
}
