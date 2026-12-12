import { describe, expect, it } from 'vitest';
import { paceFraction } from './calendar';
import {
  backSolve,
  closerPlan,
  coordinatorShares,
  DEFAULT_BENCHMARKS as B,
  expectedByToday,
  sharesAddUp,
  splitPlan,
  whatItTakes,
} from './funnel';
import {
  conversion,
  depthGate,
  depthOf,
  implausible,
  sntOfferFrom,
  visitedToOffered,
  weakestStep,
} from './funnel-conversion';

describe('Rentals funnel rules (spec 12)', () => {
  it('RNT-FUN-004 works the plan back from the target', () => {
    expect(backSolve(525000, 20000, B, 5)).toEqual({
      rented: 27,
      offers: 36,
      snt: 180,
      visited: 36,
      prospects: 90,
      leads: 225,
      postings: 29,
    });
  });

  it('RNT-FUN-005 splits the plan 50/50, rounding up', () => {
    const half = splitPlan(backSolve(525000, 20000, B, 5), 0.5);
    expect(half).toEqual({
      rented: 14,
      offers: 18,
      snt: 90,
      visited: 18,
      prospects: 45,
      leads: 113,
      postings: 15,
    });
  });

  it('RNT-FUN-005 shares: set ones, else equal; must add up to 100', () => {
    expect(coordinatorShares(['a', 'b'], null)).toEqual({ a: 0.5, b: 0.5 });
    expect(coordinatorShares(['a', 'b'], { a: 60, b: 40 })).toEqual({ a: 0.6, b: 0.4 });
    expect(sharesAddUp([60, 30])).toBe(false);
    expect(sharesAddUp([33.3, 33.3, 33.3])).toBe(true);
  });

  it('RNT-FUN-003 conversion against benchmarks, coloured', () => {
    const amber = conversion({ leads: 200, prospects: 76 }, B).find((s) => s.key === 'leads')!;
    expect(amber.actual).toBeCloseTo(0.38);
    expect(amber.ratio).toBeCloseTo(0.95);
    expect(amber.tone).toBe('amber');
    expect(conversion({ leads: 200, prospects: 60 }, B).find((s) => s.key === 'leads')!.tone).toBe(
      'red',
    );
    expect(conversion({ leads: 200, prospects: 90 }, B).find((s) => s.key === 'leads')!.tone).toBe(
      'good',
    );
  });

  it('RNT-FUN-003 a step with nothing before it shows — and is never the weakest', () => {
    const steps = conversion(
      { postings: 0, leads: 200, prospects: 76, visited: 36, snt: 180, offers: 36, rented: 27 },
      B,
    );
    expect(steps[0].actual).toBeNull();
    expect(weakestStep(steps)!.key).toBe('leads');
  });

  it('RNT-FUN-007 depth and the warning-only gate', () => {
    expect(depthOf(52, 10)).toBeCloseTo(5.2);
    expect(depthGate(5.2, 5).isOpen).toBe(true);
    expect(depthOf(10, 0)).toBeNull();
    expect(depthGate(null, 5)).toEqual({ isOpen: true, gate: 5 });
    expect(depthGate(4.6, 5)).toEqual({ isOpen: false, gate: 5 });
  });

  it('RNT-FUN-006 what it takes', () => {
    const plan = backSolve(525000, 20000, B, 5);
    const offers = whatItTakes(plan, { offers: 20 }, 8).find((n) => n.stage === 'offers')!;
    expect(offers).toEqual({ stage: 'offers', need: 16, perDay: 2 });
    expect(whatItTakes(plan, { offers: 50 }, 8).find((n) => n.stage === 'offers')!.need).toBe(0);
  });

  it('RNT-FUN-001 plausibility warns on counts out of order', () => {
    expect([...implausible({ leads: 30, prospects: 45 })].sort()).toEqual(['leads', 'prospects']);
    expect(implausible({ leads: 200, prospects: 80, visited: 30, offers: 10 }).size).toBe(0);
  });

  it('RNT-FUN-008 Visited → Offered is stored as S&T → Offer', () => {
    expect(sntOfferFrom(0.9, 5)).toBe(0.18);
    expect(visitedToOffered(0.18, 5)).toBeCloseTo(0.9);
  });

  it("RNT-FUN-010 a closer's plan from their Target level", () => {
    expect(closerPlan(7 * 30000, 20000, B, 5).deals).toBe(11);
  });

  it("RNT-HOME-001 the part of the month gone, by working days, from each person's own start", () => {
    expect(paceFraction('2026-12-01', '2026-12-12', [2])).toBeCloseTo(10 / 26);
    expect(paceFraction('2026-11-01', '2026-11-20', [2], '2026-11-16')).toBeCloseTo(4 / 13); // joined 16-Nov
    expect(paceFraction('2026-11-01', '2026-12-12', [2])).toBe(1);
    expect(paceFraction('2027-01-01', '2026-12-12', [2])).toBe(0);
    expect(expectedByToday(backSolve(525000, 20000, B, 5), 10 / 26).offers).toBe(14); // 36 × 10/26 = 13.8
  });
});
