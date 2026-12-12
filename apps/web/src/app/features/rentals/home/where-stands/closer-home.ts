/**
 * The figures behind a closer's "Do next" line and Money block (spec 17, SRS §3.4 parts 1 and
 * 3), from the person's month and the deals the viewer can read. Rules come from
 * @keystone/rules; this file only gathers their inputs.
 */
import {
  closerPlan,
  depthOf,
  doNext,
  DoNext,
  expectedBy,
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

export function closerDoNext(input: CloserMonthInput): DoNext {
  const { person, target, fraction } = input;
  const plan = closerPlan(target, input.netPerDeal, input.benchmarks, person.depthGate);
  const counts = person.counts;
  const pace = (done: number | null, monthTarget: number) => ({
    done,
    expected: expectedBy(monthTarget, fraction),
    target: monthTarget,
  });
  const isRevenue = (person.kind === 'pod' || person.kind === 'revenue') && !!person.revenuePlan;
  const levels = isRevenue && person.base ? revenueLevels(person.base, person.revenuePlan!) : null;
  return doNext({
    isRunningMonth: input.isRunningMonth,
    visits: pace(counts?.visited ?? null, target ? plan.visited : 0),
    offers: pace(counts?.offers ?? null, target ? plan.offers : 0),
    deals: pace(person.deals, target ? plan.deals : 0),
    hotProspects: { now: counts?.hotProspects ?? null, minimum: input.minimums.hotProspects },
    activeOffers: { now: counts?.activeOffers ?? null, minimum: input.minimums.activeOffers },
    depth: { value: depthOf(counts?.snt ?? null, counts?.visited ?? null), gate: person.depthGate },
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
