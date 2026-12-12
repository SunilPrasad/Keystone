/**
 * Rentals incentives (spec 16, RNT-INC-001 to RNT-INC-003): the plans, the revenue slab, the
 * count slab, the levels and zones. Every rate, multiple and bonus comes in with the plan;
 * nothing is written in here (CFG-005).
 */
import { Zone } from './rentals';

/** A revenue plan (Manager, Sales Executive). Rates are fractions: 0.05 = 5%. */
export interface RevenuePlan {
  r1: number;
  r2: number;
  r3: number;
  bonus: number;
  multiples: { threshold: number; target: number; excellent: number };
}

/** A count plan (Coordinator): levels are shares of the monthly target x; rates are ₹ per point. */
export interface CountPlan {
  t: number;
  excl: number;
  r1: number;
  bonus: number;
  r2: number;
  r3: number;
  points?: Record<string, number>;
}

/** Revenue levels in rupees: Threshold, Target, Excellent (RNT-TGT-005). */
export interface RevenueLevels {
  threshold: number;
  target: number;
  excellent: number;
}
/** Count levels in points: lo = floor(t·x), x, hi = floor(excl·x) (R-4.5.3). */
export interface CountLevels {
  lo: number;
  x: number;
  hi: number;
}

const ROUNDING = 1e-9;
const floorPoints = (points: number) => Math.floor(points + ROUNDING);
const orZero = (value: unknown) =>
  value === null || value === undefined || Number.isNaN(Number(value)) ? 0 : Number(value);

/** Levels from the fixed pay F (own fixed, or Pod Pay for a manager): multiple × F. */
export function revenueLevels(base: number, plan: RevenuePlan): RevenueLevels {
  const { threshold, target, excellent } = plan.multiples;
  return { threshold: threshold * base, target: target * base, excellent: excellent * base };
}

/**
 * The revenue slab (R-4.1.6): nothing below Threshold; r1 from Threshold to Target; the bonus
 * once Target is reached; r2 from Target to Excellent; r3 above. No cap.
 */
export function revenueIncentive(
  brokerage: number,
  levels: RevenueLevels,
  plan: RevenuePlan,
): number {
  const { threshold, target, excellent } = levels;
  if (!(target > 0)) return 0;
  return (
    plan.r1 * Math.max(0, Math.min(brokerage, target) - threshold) +
    (brokerage >= target ? plan.bonus : 0) +
    plan.r2 * Math.max(0, Math.min(brokerage, excellent) - target) +
    plan.r3 * Math.max(0, brokerage - excellent)
  );
}

/** Count levels from the typed target x, prorated by the share of the month on the roster (D-017). */
export function countLevels(x: number, share: number, plan: CountPlan): CountLevels {
  const proratedX = Math.round(orZero(x) * orZero(share) * 100) / 100;
  return {
    lo: floorPoints(plan.t * proratedX),
    x: proratedX,
    hi: floorPoints(plan.excl * proratedX),
  };
}

/** The count slab (R-4.5.3). With no x set the result is nil. */
export function countIncentive(points: number, levels: CountLevels, plan: CountPlan): number {
  const { lo, x, hi } = levels;
  if (!(x > 0)) return 0;
  return (
    plan.r1 * Math.max(0, Math.min(points, x) - lo) +
    (points >= x ? plan.bonus : 0) +
    plan.r2 * Math.max(0, Math.min(points, hi) - x) +
    plan.r3 * Math.max(0, points - hi)
  );
}

/** Zone of a revenue measure: the same four zones as the team (D-032). */
export function revenueZone(brokerage: number, levels: RevenueLevels): Zone {
  if (brokerage < levels.threshold) return 'poor';
  if (brokerage < levels.target) return 'needs_improvement';
  return brokerage < levels.excellent ? 'good' : 'excellent';
}

/** Zone of a count: reaching x is Good, as reaching the target is for revenue (D-032). */
export function countZone(points: number, levels: CountLevels): Zone {
  if (points <= levels.lo) return 'poor';
  if (points < levels.x) return 'needs_improvement';
  return points <= levels.hi ? 'good' : 'excellent';
}
