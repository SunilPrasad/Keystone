import { describe, expect, it } from 'vitest';
import { countLevels, revenueLevels } from './incentive';
import { countCurve, revenueCurve } from './incentive-curve';
import { COORDINATOR_PLAN, POD_PLAN } from './testing/plans';

describe('the My incentive graph (RNT-INC-006)', () => {
  it('RNT-INC-006 a manager with nothing closed: bands, steps, scale and the next level', () => {
    const curve = revenueCurve(0, revenueLevels(75000, POD_PLAN), POD_PLAN);
    expect(curve.earned).toBe(0);
    expect(curve.zone).toBe('poor');
    expect(curve.steps.map((s) => s.amount)).toEqual([12500, 35000]);
    expect(curve.max).toBe(1050000);
    expect(curve.bands.map((b) => b.zone)).toEqual([
      'poor',
      'needs_improvement',
      'good',
      'excellent',
    ]);
    expect(curve.next).toEqual({ level: 'first', at: 375000, gap: 375000 });
  });

  it('RNT-INC-002 two managers share the pod incentive equally', () => {
    const curve = revenueCurve(245000, revenueLevels(35000, POD_PLAN), POD_PLAN, 2);
    expect(curve.earned).toBe(4250);
  });

  it('RNT-INC-006 a Sales Executive past Target: Excellent is next', () => {
    const curve = revenueCurve(200000, revenueLevels(25000, POD_PLAN), POD_PLAN);
    expect(curve.earned).toBe(10000);
    expect(curve.next).toEqual({ level: 'excellent', at: 250000, gap: 50000 });
  });

  it('RNT-INC-003 a coordinator with 15 points on x = 15 earns ₹7,500', () => {
    const curve = countCurve(15, countLevels(15, 1, COORDINATOR_PLAN), COORDINATOR_PLAN);
    expect(curve.earned).toBe(7500);
    expect(curve.next).toEqual({ level: 'excellent', at: 23, gap: 8 });
  });

  it('RNT-INC-006 a coordinator below the first rupee: steps and scale', () => {
    const curve = countCurve(3, countLevels(12, 1, COORDINATOR_PLAN), COORDINATOR_PLAN);
    expect(curve.max).toBe(22);
    expect(curve.steps).toEqual([
      { level: 'first', at: 9, amount: 500 },
      { level: 'target', at: 12, amount: 7000 },
      { level: 'excellent', at: 18, amount: 13000 },
    ]);
    expect(curve.next).toEqual({ level: 'first', at: 9, gap: 6 });
  });
});
