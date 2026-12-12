import { DEFAULT_BENCHMARKS } from '@keystone/rules';
import { vi } from 'vitest';
import { IncentiveMonth, IncentivePerson, IncentiveRepository } from '../data/incentive.repository';

export const REVENUE_PLAN = {
  r1: 0.05,
  r2: 0.1,
  r3: 0.15,
  bonus: 5000,
  multiples: { threshold: 5, target: 7, excellent: 10 },
};
export const COUNT_PLAN = {
  t: 0.7,
  excl: 1.5,
  r1: 500,
  bonus: 5000,
  r2: 1000,
  r3: 1500,
  points: { 'Direct-Portfolio': 2, Release: 1 },
};

export function incentivePerson(over: Partial<IncentivePerson> = {}): IncentivePerson {
  const seat = over.seat ?? 'executive';
  return {
    rosterId: 'se1',
    name: 'Ravi Deshmukh',
    designation: '',
    seat,
    mine: false,
    joinedOn: '2026-04-01',
    leftOn: null,
    share: 1,
    kind: seat === 'coordinator' ? 'count' : seat === 'manager' ? 'pod' : 'revenue',
    revenuePlan: seat === 'coordinator' ? null : REVENUE_PLAN,
    countPlan: seat === 'coordinator' ? COUNT_PLAN : null,
    depthGate: 5,
    base: seat === 'coordinator' ? null : 25000,
    fixed: seat === 'coordinator' ? null : 25000,
    managers: 1,
    value: 0,
    x: null,
    depthVisited: null,
    depthSnt: null,
    counts: null,
    deals: 0,
    podDeals: null,
    ...over,
  };
}

export function incentiveMonth(over: Partial<IncentiveMonth> = {}): IncentiveMonth {
  return {
    month: '2026-12-01',
    loggingStarted: true,
    benchmarks: DEFAULT_BENCHMARKS,
    planningNetPerDeal: 20000,
    minimums: { activeOffers: 2, hotProspects: 10 },
    people: [],
    ...over,
  };
}

/** A stand-in for IncentiveRepository in UI tests; by default nobody is in a pay seat. */
export function fakeIncentive(
  month: (m: string) => IncentiveMonth | null = (m) => incentiveMonth({ month: m }),
) {
  return {
    month: vi.fn(async (_t: string, m: string) => month(m)),
    saveCloserCounts: vi.fn(async (): Promise<string | null> => null),
    saveCoordinatorTarget: vi.fn(async (): Promise<string | null> => null),
  };
}
export const asIncentive = (f: ReturnType<typeof fakeIncentive>) =>
  f as unknown as IncentiveRepository;
