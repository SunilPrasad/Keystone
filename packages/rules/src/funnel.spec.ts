import { describe, expect, it } from 'vitest';
import {
  backSolve,
  closerPlan,
  expectedByToday,
  paceFraction,
  conversion,
  coordinatorShares,
  DEFAULT_BENCHMARKS as B,
  depthGate,
  depthOf,
  implausible,
  sharesAddUp,
  sntOfferFrom,
  splitPlan,
  visitedToOffered,
  weakestStep,
  whatItTakes,
} from './funnel';

describe('Rentals funnel rules (spec 12)', () => {
  it('works the plan back from the target (RNT-FUN-004)', () => {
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

  it('splits the plan 50/50, rounding up (RNT-FUN-005)', () => {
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

  it('shares: set ones, else equal; must add up to 100 (RNT-FUN-005)', () => {
    expect(coordinatorShares(['a', 'b'], null)).toEqual({ a: 0.5, b: 0.5 });
    expect(coordinatorShares(['a', 'b'], { a: 60, b: 40 })).toEqual({ a: 0.6, b: 0.4 });
    expect(sharesAddUp([60, 30])).toBe(false);
    expect(sharesAddUp([33.3, 33.3, 33.3])).toBe(true);
  });

  it('conversion against benchmarks, coloured (RNT-FUN-003)', () => {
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

  it('a step with nothing before it shows — and is never the weakest', () => {
    const steps = conversion(
      { postings: 0, leads: 200, prospects: 76, visited: 36, snt: 180, offers: 36, rented: 27 },
      B,
    );
    expect(steps[0].actual).toBeNull();
    expect(weakestStep(steps)!.key).toBe('leads');
  });

  it('depth and the warning-only gate (RNT-FUN-007)', () => {
    expect(depthOf(52, 10)).toBeCloseTo(5.2);
    expect(depthGate(5.2, 5).open).toBe(true);
    expect(depthOf(10, 0)).toBeNull();
    expect(depthGate(null, 5)).toEqual({ open: true, text: 'depth gate open' });
    const low = depthGate(4.6, 5);
    expect(low.text).toBe('depth below 5 — warning only, incentive paid');
    expect(low.text).not.toMatch(/no incentive/i);
  });

  it('what it takes (RNT-FUN-006)', () => {
    const plan = backSolve(525000, 20000, B, 5);
    const offers = whatItTakes(plan, { offers: 20 }, 8).find((n) => n.stage === 'offers')!;
    expect(offers).toEqual({ stage: 'offers', need: 16, perDay: 2 });
    expect(whatItTakes(plan, { offers: 50 }, 8).find((n) => n.stage === 'offers')!.need).toBe(0);
  });

  it('plausibility warns on counts out of order (RNT-FUN-001)', () => {
    expect([...implausible({ leads: 30, prospects: 45 })].sort()).toEqual(['leads', 'prospects']);
    expect(implausible({ leads: 200, prospects: 80, visited: 30, offers: 10 }).size).toBe(0);
  });

  it('Visited → Offered is stored as S&T → Offer (RNT-FUN-008)', () => {
    expect(sntOfferFrom(0.9, 5)).toBe(0.18);
    expect(visitedToOffered(0.18, 5)).toBeCloseTo(0.9);
  });

  it("a closer's plan from their Target level (RNT-FUN-010)", () => {
    expect(closerPlan(7 * 30000, 20000, B, 5).deals).toBe(11);
  });

  it("the part of the month gone, by working days, from each person's own start", () => {
    expect(paceFraction('2026-12-01', '2026-12-12', [2])).toBeCloseTo(10 / 26);
    expect(paceFraction('2026-11-01', '2026-11-20', [2], '2026-11-16')).toBeCloseTo(4 / 13); // joined 16-Nov
    expect(paceFraction('2026-11-01', '2026-12-12', [2])).toBe(1);
    expect(paceFraction('2027-01-01', '2026-12-12', [2])).toBe(0);
    expect(expectedByToday(backSolve(525000, 20000, B, 5), 10 / 26).offers).toBe(14); // 36 × 10/26 = 13.8
  });
});
