/**
 * The shape of the "My incentive" graph (spec 16, RNT-INC-006; old app incentive/curve.js with
 * the four zones of D-032): the pay line, the zone bands, the payout steps, the marker and the
 * next level. Figures only; the screen writes the words.
 */
import {
  CountLevels,
  countIncentive,
  CountPlan,
  countZone,
  RevenueLevels,
  revenueIncentive,
  RevenuePlan,
  revenueZone,
} from './incentive';
import { Zone } from './rentals';

export type CurveLevel = 'first' | 'target' | 'excellent';

export interface CurvePoint {
  x: number;
  y: number;
}
export interface CurveBand {
  zone: Zone;
  from: number;
  to: number;
}
export interface CurveStep {
  level: CurveLevel;
  at: number;
  amount: number;
}
export interface Curve {
  points: CurvePoint[];
  /** Points dotted on the line (each point, or every ₹50k), with the amount on hover. */
  dots: CurvePoint[];
  max: number;
  bands: CurveBand[];
  steps: CurveStep[];
  marker: CurvePoint;
  /** The next level above the marker, with how far it is; null above Excellent. */
  next: { level: CurveLevel; at: number; gap: number } | null;
  zone: Zone;
  earned: number;
}

const RUPEE_STEP = 50_000;

/** A Manager's or Sales Executive's graph; a pod incentive is split between `split` managers. */
export function revenueCurve(
  value: number,
  levels: RevenueLevels,
  plan: RevenuePlan,
  split = 1,
): Curve {
  const shares = Math.max(1, split);
  const incentiveAt = (brokerage: number) => revenueIncentive(brokerage, levels, plan) / shares;
  const measure = Math.max(0, value);
  const max =
    Math.ceil(Math.max(levels.excellent * 1.4, measure * 1.1, RUPEE_STEP) / RUPEE_STEP) *
    RUPEE_STEP;
  const points = [
    { x: 0, y: 0 },
    { x: levels.threshold, y: 0 },
    { x: levels.target, y: incentiveAt(levels.target - 0.01) },
    { x: levels.target, y: incentiveAt(levels.target) },
    { x: levels.excellent, y: incentiveAt(levels.excellent) },
    { x: max, y: incentiveAt(max) },
  ];
  const dots: CurvePoint[] = [];
  for (let x = 0; x <= max; x += RUPEE_STEP) dots.push({ x, y: incentiveAt(x) });
  const earned = incentiveAt(measure);
  return {
    points,
    dots,
    max,
    bands: [
      { zone: 'poor', from: 0, to: levels.threshold },
      { zone: 'needs_improvement', from: levels.threshold, to: levels.target },
      { zone: 'good', from: levels.target, to: levels.excellent },
      { zone: 'excellent', from: levels.excellent, to: max },
    ],
    steps: [
      { level: 'target', at: levels.target, amount: incentiveAt(levels.target) },
      { level: 'excellent', at: levels.excellent, amount: incentiveAt(levels.excellent) },
    ],
    marker: { x: measure, y: earned },
    next: nextLevel(measure, [
      ['first', levels.threshold, measure <= levels.threshold],
      ['target', levels.target, measure < levels.target],
      ['excellent', levels.excellent, measure < levels.excellent],
    ]),
    zone: revenueZone(measure, levels),
    earned,
  };
}

/** A coordinator's graph, in points (R-4.5.3). */
export function countCurve(value: number, levels: CountLevels, plan: CountPlan): Curve {
  const incentiveAt = (points: number) => countIncentive(points, levels, plan);
  const measure = Math.max(0, value);
  let max = Math.max(
    levels.hi + Math.max(3, Math.ceil(levels.x * 0.3)),
    Math.ceil(measure) + 1,
    20,
  );
  max += max % 2;
  const points: CurvePoint[] = [];
  for (let n = 0; n <= max; n++) points.push({ x: n, y: incentiveAt(n) });
  const firstPaid = levels.lo + 1;
  const earned = incentiveAt(measure);
  return {
    points,
    dots: points,
    max,
    bands: [
      { zone: 'poor', from: 0, to: levels.lo + 0.5 },
      { zone: 'needs_improvement', from: levels.lo + 0.5, to: levels.x - 0.5 },
      { zone: 'good', from: levels.x - 0.5, to: levels.hi + 0.5 },
      { zone: 'excellent', from: levels.hi + 0.5, to: max },
    ],
    steps: [
      { level: 'first', at: firstPaid, amount: incentiveAt(firstPaid) },
      { level: 'target', at: levels.x, amount: incentiveAt(levels.x) },
      { level: 'excellent', at: levels.hi, amount: incentiveAt(levels.hi) },
    ],
    marker: { x: measure, y: earned },
    next: nextLevel(measure, [
      ['first', firstPaid, measure < firstPaid],
      ['target', levels.x, measure < levels.x],
      ['excellent', levels.hi + 1, measure < levels.hi + 1],
    ]),
    zone: countZone(measure, levels),
    earned,
  };
}

function nextLevel(measure: number, candidates: [CurveLevel, number, boolean][]): Curve['next'] {
  const found = candidates.find(([, , isAhead]) => isAhead);
  if (!found) return null;
  const [level, at] = found;
  return { level, at, gap: Math.round((at - measure) * 100) / 100 };
}
