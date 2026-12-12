/**
 * Rentals incentives (spec 16, first part): the revenue slab, the count slab, the levels and
 * zones, and everything the "My incentive" graph shows. Pure functions; every rate, multiple
 * and bonus comes in with the plan, nothing is written in here (CFG-005).
 */
import { rupees, rupeesShort } from './money';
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

const EPS = 1e-9;
const floor = (v: number) => Math.floor(v + EPS);
const n0 = (v: unknown) =>
  v === null || v === undefined || Number.isNaN(Number(v)) ? 0 : Number(v);

/** Levels from the fixed pay F (own fixed, or Pod Pay for a manager): multiple × F. */
export function revenueLevels(base: number, plan: RevenuePlan): RevenueLevels {
  const m = plan.multiples;
  return { threshold: m.threshold * base, target: m.target * base, excellent: m.excellent * base };
}

/**
 * The revenue slab (R-4.1.6): nothing below Threshold; r1 from Threshold to Target; the bonus
 * once Target is reached; r2 from Target to Excellent; r3 above. No cap.
 */
export function revenueIncentive(a: number, lv: RevenueLevels, plan: RevenuePlan): number {
  if (!(lv.target > 0)) return 0;
  const { threshold: th, target: t, excellent: e } = lv;
  return (
    plan.r1 * Math.max(0, Math.min(a, t) - th) +
    (a >= t ? plan.bonus : 0) +
    plan.r2 * Math.max(0, Math.min(a, e) - t) +
    plan.r3 * Math.max(0, a - e)
  );
}

/** Count levels from the typed target x, prorated by the share of the month on the roster (D-017). */
export function countLevels(x: number, share: number, plan: CountPlan): CountLevels {
  const px = Math.round(n0(x) * n0(share) * 100) / 100;
  return { lo: floor(plan.t * px), x: px, hi: floor(plan.excl * px) };
}

/** The count slab (R-4.5.3). With no x set the result is nil. */
export function countIncentive(n: number, lv: CountLevels, plan: CountPlan): number {
  if (!(lv.x > 0)) return 0;
  const { lo, x, hi } = lv;
  return (
    plan.r1 * Math.max(0, Math.min(n, x) - lo) +
    (n >= x ? plan.bonus : 0) +
    plan.r2 * Math.max(0, Math.min(n, hi) - x) +
    plan.r3 * Math.max(0, n - hi)
  );
}

/** Zone of a revenue measure: the same four zones as the team (D-032). */
export function revenueZone(a: number, lv: RevenueLevels): Zone {
  return a < lv.threshold
    ? 'poor'
    : a < lv.target
      ? 'needs_improvement'
      : a < lv.excellent
        ? 'good'
        : 'excellent';
}

/** Zone of a count: reaching x is Good, as reaching the target is for revenue (D-032). */
export function countZone(n: number, lv: CountLevels): Zone {
  return n <= lv.lo ? 'poor' : n < lv.x ? 'needs_improvement' : n <= lv.hi ? 'good' : 'excellent';
}

// ---------------------------------------------------------------------------------------------
// The "My incentive" graph (old app incentive/curve.js, with the four zones of D-032)
// ---------------------------------------------------------------------------------------------

export type CurveKind = 'revenue' | 'pod' | 'count';

export interface CurveInput {
  kind: CurveKind;
  /** The measure the marker sits on: ₹ of brokerage, or points. */
  value: number;
  revenue?: { levels: RevenueLevels; plan: RevenuePlan; base: number | null; split: number };
  count?: { levels: CountLevels; plan: CountPlan };
  /** Who it is about: "You are", "Pod is", or the person's name. */
  subject: 'you' | 'pod' | string;
}

export interface CurveBand {
  zone: Zone;
  from: number;
  to: number;
  caption: string;
}
export interface CurveStep {
  name: 'first' | 'target' | 'excellent';
  at: number;
  amount: number;
}
export interface Curve {
  points: { x: number; y: number }[];
  /** Points to dot on the line (each point, or every ₹50k), with the amount on hover. */
  dots: { x: number; y: number }[];
  max: number;
  bands: CurveBand[];
  steps: CurveStep[];
  marker: { x: number; y: number };
  next: { name: string; at: number; gap: number } | null;
  zone: Zone;
  earned: number;
  headline: string;
  arrow: string;
  footer: string;
}

const STEP_50K = 50_000;
const plural = (n: number, one: string, many: string) => `${fmtCount(n)} ${n === 1 ? one : many}`;
const fmtCount = (n: number) => String(Math.round(n * 100) / 100);
const pct = (r: number) => `${Math.round(r * 1000) / 10}%`;

/** Everything the graph and its words need, from the plan and the levels only. */
export function incentiveCurve(c: CurveInput): Curve {
  return c.kind === 'count' ? countCurve(c) : revenueCurve(c);
}

function revenueCurve(c: CurveInput): Curve {
  const r = c.revenue!;
  const { levels: lv, plan } = r;
  const split = Math.max(1, r.split);
  const at = (a: number) => revenueIncentive(a, lv, plan) / split;
  const v = Math.max(0, c.value);
  const max = Math.ceil(Math.max(lv.excellent * 1.4, v * 1.1, STEP_50K) / STEP_50K) * STEP_50K;
  const points = [
    { x: 0, y: 0 },
    { x: lv.threshold, y: 0 },
    { x: lv.target, y: at(lv.target - 0.01) },
    { x: lv.target, y: at(lv.target) },
    { x: lv.excellent, y: at(lv.excellent) },
    { x: max, y: at(max) },
  ];
  const dots: { x: number; y: number }[] = [];
  for (let x = 0; x <= max; x += STEP_50K) dots.push({ x, y: at(x) });
  const m = plan.multiples;
  const of = c.kind === 'pod' ? 'pod fixed pay' : 'fixed pay';
  const bands: CurveBand[] = [
    { zone: 'poor', from: 0, to: lv.threshold, caption: '' },
    {
      zone: 'needs_improvement',
      from: lv.threshold,
      to: lv.target,
      caption: `from ${rupeesShort(lv.threshold)}`,
    },
    {
      zone: 'good',
      from: lv.target,
      to: lv.excellent,
      caption: `from ${rupeesShort(lv.target)}\n(Target: ${m.target}× of ${of}${r.base !== null ? ' ' + rupees(r.base) : ''})`,
    },
    {
      zone: 'excellent',
      from: lv.excellent,
      to: max,
      caption: `from ${rupeesShort(lv.excellent)}`,
    },
  ];
  const steps: CurveStep[] = [
    { name: 'target', at: lv.target, amount: at(lv.target) },
    { name: 'excellent', at: lv.excellent, amount: at(lv.excellent) },
  ];
  const earned = at(v);
  const next =
    v <= lv.threshold
      ? { name: 'your first ₹', at: lv.threshold, gap: lv.threshold - v }
      : v < lv.target
        ? { name: 'Target', at: lv.target, gap: lv.target - v }
        : v < lv.excellent
          ? { name: 'Excellent', at: lv.excellent, gap: lv.excellent - v }
          : null;
  const subj = c.subject === 'you' ? 'You are' : c.subject === 'pod' ? 'Pod is' : `${c.subject} is`;
  const atTarget = rupees(at(lv.target));
  const headline = !(lv.target > 0)
    ? 'No fixed pay is set, so there are no levels yet.'
    : v >= lv.excellent
      ? `Every extra ₹1L = ${rupees((plan.r3 * 100_000) / split)}`
      : v >= lv.target
        ? `${rupeesShort(lv.excellent - v)} more to Excellent (${rupees(at(lv.excellent))})`
        : v > lv.threshold
          ? `${subj} ${rupeesShort(lv.target - v)} from Target (${atTarget})`
          : `${subj} ${rupeesShort(lv.threshold - v)} from your incentive starting and ${rupeesShort(lv.target - v)} from Target (${atTarget})`;
  const arrow = next && next.gap > 0 ? `${rupeesShort(next.gap)} more to ${next.name}` : '';
  const based = r.base !== null ? `Based on ${rupees(r.base)} ${of}: ` : '';
  const footer =
    `${based}${pct(plan.r1)} of brokerage from ${m.threshold}× to ${m.target}× · +${rupees(plan.bonus)} at ${m.target}× · ` +
    `${pct(plan.r2)} from ${m.target}× to ${m.excellent}× · ${pct(plan.r3)} above ${m.excellent}× · no cap` +
    (split > 1 ? ` · split equally between ${split} managers` : '');
  return {
    points,
    dots,
    max,
    bands,
    steps,
    marker: { x: v, y: earned },
    next,
    zone: revenueZone(v, lv),
    earned,
    headline,
    arrow,
    footer,
  };
}

function countCurve(c: CurveInput): Curve {
  const { levels: lv, plan } = c.count!;
  const at = (n: number) => countIncentive(n, lv, plan);
  const v = Math.max(0, c.value);
  let max = Math.max(lv.hi + Math.max(3, Math.ceil(lv.x * 0.3)), Math.ceil(v) + 1, 20);
  max += max % 2;
  const points: { x: number; y: number }[] = [];
  for (let n = 0; n <= max; n++) points.push({ x: n, y: at(n) });
  const bands: CurveBand[] = [
    { zone: 'poor', from: 0, to: lv.lo + 0.5, caption: '' },
    { zone: 'needs_improvement', from: lv.lo + 0.5, to: lv.x - 0.5, caption: `from ${lv.lo + 1}` },
    {
      zone: 'good',
      from: lv.x - 0.5,
      to: lv.hi + 0.5,
      caption: `from ${fmtCount(lv.x)}\n(your target)`,
    },
    { zone: 'excellent', from: lv.hi + 0.5, to: max, caption: `above ${lv.hi}` },
  ];
  const first = lv.lo + 1;
  const steps: CurveStep[] = [
    { name: 'first', at: first, amount: at(first) },
    { name: 'target', at: lv.x, amount: at(lv.x) },
    { name: 'excellent', at: lv.hi, amount: at(lv.hi) },
  ];
  const earned = at(v);
  const pick = (
    [
      ['your first ₹', first],
      ['Target', lv.x],
      ['Excellent', lv.hi + 1],
    ] as [string, number][]
  ).find((s) => v < s[1]);
  const next = pick
    ? { name: pick[0], at: pick[1], gap: Math.round((pick[1] - v) * 100) / 100 }
    : null;
  const subj = c.subject === 'you' ? 'You are' : c.subject === 'pod' ? 'Pod is' : `${c.subject} is`;
  const pts = (n: number) => plural(n, 'point', 'points');
  const atTarget = rupees(at(lv.x));
  const headline = !(lv.x > 0)
    ? 'No target x is set for this month yet.'
    : v >= lv.hi
      ? `Every extra point = ${rupees(plan.r3)}`
      : v >= lv.x
        ? `${pts(lv.hi - v)} more to Excellent (${rupees(at(lv.hi))})`
        : first - v > 0
          ? `${subj} ${pts(first - v)} from your first ₹ and ${pts(lv.x - v)} from Target (${atTarget})`
          : `${subj} ${pts(lv.x - v)} from Target — that takes you from ${rupees(at(v))} to ${atTarget}`;
  const arrow = next && next.gap > 0 && lv.x > 0 ? `${pts(next.gap)} more to ${next.name}` : '';
  const weights = plan.points
    ? ' · points per deal: ' +
      Object.entries(plan.points)
        .map(([t, p]) => `${t} ${p}`)
        .join(', ')
    : '';
  const footer =
    `${rupees(plan.r1)} per point above ${lv.lo} · +${rupees(plan.bonus)} at ${fmtCount(lv.x)} · ` +
    `${rupees(plan.r2)} per point up to ${lv.hi} · ${rupees(plan.r3)} per point above · no cap${weights}`;
  return {
    points,
    dots: points,
    max,
    bands,
    steps,
    marker: { x: v, y: earned },
    next,
    zone: countZone(v, lv),
    earned,
    headline,
    arrow,
    footer,
  };
}
