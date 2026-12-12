import { describe, expect, it } from 'vitest';
import { DEFAULT_BENCHMARKS } from './funnel';
import { FunnelCoordinatorInput, funnelView } from './funnel-view';

const coord = (id: string, c: Partial<FunnelCoordinatorInput>): FunnelCoordinatorInput => ({
  id,
  name: id,
  active: true,
  mine: false,
  hasCounts: true,
  visited: null,
  snt: null,
  offers: null,
  agrVisited: null,
  agrSnt: null,
  agrOffers: null,
  rentedOwn: null,
  agrRented: null,
  points: null,
  ...c,
});
const input = {
  target: 525000,
  netPerDeal: 20000,
  benchmarks: DEFAULT_BENCHMARKS,
  depthGate: 5,
  team: { postings: 28, leads: 30, prospects: 45, scheduled: 40 },
  rentedOwn: 9,
  agrRented: 2,
  unassigned: 1,
  coordinators: [
    coord('meera', {
      visited: 20,
      snt: 104,
      offers: 18,
      agrVisited: 3,
      rentedOwn: 6,
      agrRented: 2,
      points: 14,
    }),
    coord('nikhil', {
      visited: 16,
      snt: 70,
      offers: 10,
      agrVisited: 1,
      rentedOwn: 2,
      agrRented: 0,
      points: 4,
    }),
  ],
  shares: null,
  workingDaysLeft: 8,
};

describe('funnel view (spec 12)', () => {
  it("RNT-FUN-001 team visited, S&T and offers are the coordinators' sum", () => {
    const v = funnelView(input);
    expect(v.team.counts).toMatchObject({ visited: 36, snt: 174, offers: 28, rented: 9 });
    expect(v.agr).toEqual({ visited: 4, snt: null, offers: null, rented: 2 });
  });

  it('RNT-FUN-001 flags counts out of order without refusing them', () => {
    expect([...funnelView(input).team.flagged].sort()).toEqual(['leads', 'prospects']);
  });

  it('RNT-FUN-005 each coordinator gets their share of the plan, equal when none set', () => {
    const v = funnelView(input);
    expect(v.coordinators.map((c) => c.plan.offers)).toEqual([18, 18]);
    const set = funnelView({ ...input, shares: { meera: 60, nikhil: 40 } });
    expect(set.coordinators.map((c) => c.share)).toEqual([0.6, 0.4]);
  });

  it('RNT-FUN-007 depth and gate per coordinator; what it takes in the running month only', () => {
    const v = funnelView(input);
    expect(v.coordinators[0].depth).toBeCloseTo(5.2);
    expect(v.coordinators[1].gate.isOpen).toBe(false);
    expect(v.team.takes!.find((n) => n.stage === 'offers')).toEqual({
      stage: 'offers',
      need: 8,
      perDay: 1,
    });
    expect(funnelView({ ...input, workingDaysLeft: null }).team.takes).toBeNull();
  });

  it('RNT-FUN-005 an inactive coordinator with counts gets no plan share', () => {
    const v = funnelView({
      ...input,
      coordinators: [...input.coordinators, coord('old', { active: false, visited: 2 })],
    });
    expect(v.coordinators[2].share).toBe(0);
    expect(v.coordinators[2].plan.offers).toBe(0);
  });
});
