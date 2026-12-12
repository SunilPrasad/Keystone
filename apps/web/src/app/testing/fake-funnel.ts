import { DEFAULT_BENCHMARKS } from '@keystone/rules';
import { vi } from 'vitest';
import {
  CoordinatorMonth,
  FunnelMonth,
  FunnelRepository,
  PostingsMonths,
} from '../data/funnel.repository';

export function coordinatorMonth(over: Partial<CoordinatorMonth> = {}): CoordinatorMonth {
  return {
    rosterId: 'c1',
    name: 'Meera Joshi',
    active: true,
    mine: false,
    hasCounts: true,
    visited: 20,
    snt: 104,
    offers: 18,
    agrVisited: 3,
    agrSnt: 6,
    agrOffers: 2,
    rentedOwn: 6,
    agrRented: 2,
    points: 14,
    ...over,
  };
}

export function funnelMonth(over: Partial<FunnelMonth> = {}): FunnelMonth {
  return {
    month: '2026-12-01',
    loggingStarted: true,
    team: {
      postings: 28,
      leads: 200,
      prospects: 76,
      scheduled: 50,
      verified: false,
      entered: true,
    },
    rentedOwn: 8,
    agrRented: 2,
    unassigned: 0,
    coordinators: [
      coordinatorMonth(),
      coordinatorMonth({
        rosterId: 'c2',
        name: 'Nikhil More',
        visited: 16,
        snt: 70,
        offers: 10,
        agrVisited: 1,
        agrSnt: 2,
        agrOffers: 0,
        rentedOwn: 2,
        agrRented: 0,
        points: 4,
      }),
    ],
    shares: null,
    benchmarks: DEFAULT_BENCHMARKS,
    depthGate: 5,
    ...over,
  };
}

/** Oct opening 60, Nov 20 added; used comes from the team's postings (RNT-FUN-009). */
export function postingsMonths(over: Partial<PostingsMonths> = {}): PostingsMonths {
  return {
    start: '2026-10-01',
    months: [
      { month: '2026-10-01', opening: 60, added: 0, used: 15 },
      { month: '2026-11-01', opening: null, added: 20, used: 18 },
      { month: '2026-12-01', opening: null, added: 0, used: 28 },
    ],
    ...over,
  };
}

/** A stand-in for FunnelRepository in UI tests. */
export function fakeFunnel(
  month: (m: string) => FunnelMonth | null = (m) => funnelMonth({ month: m }),
  postings: PostingsMonths | null = postingsMonths(),
) {
  return {
    month: vi.fn(async (_t: string, m: string) => month(m)),
    postings: vi.fn(async (_t: string, _to: string) => postings),
    savePostingsBalance: vi.fn(async (): Promise<string | null> => null),
    saveTeamCounts: vi.fn(async (): Promise<string | null> => null),
    saveCoordinatorCounts: vi.fn(async (): Promise<string | null> => null),
    saveShares: vi.fn(async (): Promise<string | null> => null),
    saveBenchmarks: vi.fn(async (): Promise<string | null> => null),
  };
}
export const asFunnel = (f: ReturnType<typeof fakeFunnel>) => f as unknown as FunnelRepository;
