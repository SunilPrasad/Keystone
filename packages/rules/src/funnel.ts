/**
 * Rentals funnel rules (spec 12): the plan worked back from the target, the split between
 * coordinators, conversion against benchmarks, depth and what it takes. Pure functions.
 */

/** The benchmarks in force for a month (CFG-006). Rates are fractions; postingsLeads is leads per posting. */
export interface Benchmarks {
  postingsLeads: number;
  leadProspect: number;
  prospectVisited: number;
  sntOffer: number;
  offerDeal: number;
  bandLow: number;
  bandHigh: number;
}

export const DEFAULT_BENCHMARKS: Benchmarks = {
  postingsLeads: 8,
  leadProspect: 0.4,
  prospectVisited: 0.4,
  sntOffer: 0.2,
  offerDeal: 0.75,
  bandLow: 4,
  bandHigh: 6,
};

/** The planned stages (Visits scheduled is counted but not planned, RNT-FUN-004). */
export type PlanStage =
  'postings' | 'leads' | 'prospects' | 'visited' | 'snt' | 'offers' | 'rented';
export const PLAN_STAGES: readonly PlanStage[] = [
  'postings',
  'leads',
  'prospects',
  'visited',
  'snt',
  'offers',
  'rented',
];
export const STAGE_LABEL: Record<PlanStage | 'scheduled', string> = {
  postings: 'Postings',
  leads: 'Leads',
  prospects: 'Prospects',
  scheduled: 'Visits scheduled',
  visited: 'Visited renters',
  snt: 'S&T showings',
  offers: 'Offers',
  rented: 'Rented',
};

export type Plan = Record<PlanStage, number>;
export type Counts = Partial<Record<PlanStage, number | null>>;

/** Round up, ignoring floating-point dust (36 ÷ 0.2 must be 180, not 181). */
function up(x: number): number {
  return Math.ceil(Math.round(x * 1e6) / 1e6);
}
const div = (a: number, b: number) => (b > 0 ? a / b : 0);

/** The month plan worked back from the target line, every step rounded up (RNT-FUN-004). */
export function backSolve(
  target: number,
  netPerDeal: number,
  b: Benchmarks,
  depthGate: number,
): Plan {
  const rented = up(div(Math.max(0, target), netPerDeal));
  const offers = up(div(rented, b.offerDeal));
  const snt = up(div(offers, b.sntOffer));
  const visited = up(div(snt, depthGate));
  const prospects = up(div(visited, b.prospectVisited));
  const leads = up(div(prospects, b.leadProspect));
  const postings = up(div(leads, b.postingsLeads));
  return { postings, leads, prospects, visited, snt, offers, rented };
}

/** A closer's personal plan from their own Target level (RNT-FUN-010): visited, offers and deals. */
export function closerPlan(
  targetLevel: number,
  netPerDeal: number,
  b: Benchmarks,
  depthGate: number,
) {
  const p = backSolve(targetLevel, netPerDeal, b, depthGate);
  return { visited: p.visited, offers: p.offers, deals: p.rented };
}

/**
 * Each active coordinator's share of the plan as a fraction (RNT-FUN-005). `set` is the shares in
 * force as percentages by roster id, or null; with none, the plan splits equally.
 */
export function coordinatorShares(
  activeIds: readonly string[],
  set: Record<string, number> | null,
): Record<string, number> {
  const out: Record<string, number> = {};
  if (set && Object.keys(set).length) {
    for (const id of activeIds) out[id] = (Number(set[id]) || 0) / 100;
  } else {
    for (const id of activeIds) out[id] = 1 / activeIds.length;
  }
  return out;
}

/** A coordinator's plan = the team plan step × their share, rounded up (RNT-FUN-005). */
export function splitPlan(plan: Plan, share: number): Plan {
  const out = {} as Plan;
  for (const s of PLAN_STAGES) out[s] = share > 0 ? up(plan[s] * share) : 0;
  return out;
}

/** Shares typed as percentages must add up to 100 ± 0.5. */
export function sharesAddUp(percents: readonly number[]): boolean {
  return Math.abs(percents.reduce((t, p) => t + p, 0) - 100) <= 0.5;
}

export type Tone = 'good' | 'amber' | 'red';

export interface Step {
  key: string;
  label: string;
  /** next ÷ previous, or null when the previous stage is 0. */
  actual: number | null;
  bench: number;
  /** actual ÷ benchmark. */
  ratio: number | null;
  tone: Tone | null;
  /** Shown as × (leads per posting) rather than a percentage. */
  times: boolean;
}

/** Green at or above the benchmark, amber at 80% of it or more, red below (RNT-FUN-003). */
export function toneOf(ratio: number): Tone {
  return ratio >= 1 ? 'good' : ratio >= 0.8 ? 'amber' : 'red';
}

/** Conversion of each step against its benchmark (RNT-FUN-003). Agent-client counts never enter. */
export function conversion(c: Counts, b: Benchmarks): Step[] {
  const n = (k: PlanStage) => Number(c[k]) || 0;
  const step = (
    key: string,
    label: string,
    from: PlanStage,
    to: PlanStage,
    bench: number,
    times = false,
  ): Step => {
    const actual = n(from) > 0 ? n(to) / n(from) : null;
    const ratio = actual === null || !(bench > 0) ? null : actual / bench;
    return { key, label, actual, bench, ratio, tone: ratio === null ? null : toneOf(ratio), times };
  };
  return [
    step('postings', 'Postings → Leads', 'postings', 'leads', b.postingsLeads, true),
    step('leads', 'Lead → Prospect', 'leads', 'prospects', b.leadProspect),
    step('prospects', 'Prospect → Visited', 'prospects', 'visited', b.prospectVisited),
    step('snt', 'S&T → Offer', 'snt', 'offers', b.sntOffer),
    step('offers', 'Offer → Rented', 'offers', 'rented', b.offerDeal),
  ];
}

/** The step with the lowest actual ÷ benchmark; steps without a previous stage never count. */
export function weakestStep(steps: readonly Step[]): Step | null {
  return steps.filter((s) => s.ratio !== null).sort((a, b) => a.ratio! - b.ratio!)[0] ?? null;
}

/** Depth = S&T showings ÷ visited renters; null when nothing was visited (RNT-FUN-007). */
export function depthOf(
  snt: number | null | undefined,
  visited: number | null | undefined,
): number | null {
  return visited ? (Number(snt) || 0) / visited : null;
}

/** Rentals is warning only: the gate is open at or above it, or when depth is unknown (D-020). */
export function depthGate(depth: number | null, gate: number): { open: boolean; text: string } {
  const open = depth === null || depth >= gate;
  return {
    open,
    text: open ? 'depth gate open' : `depth below ${gate} — warning only, incentive paid`,
  };
}

export interface Need {
  stage: PlanStage;
  need: number;
  perDay: number | null;
}

/** need = max(0, plan − done); per day = need ÷ working days left, to one decimal (RNT-FUN-006). */
export function whatItTakes(plan: Plan, done: Counts, workingDaysLeft: number): Need[] {
  return PLAN_STAGES.map((stage) => {
    const need = Math.max(0, plan[stage] - (Number(done[stage]) || 0));
    return {
      stage,
      need,
      perDay: workingDaysLeft > 0 ? Math.round((need / workingDaysLeft) * 10) / 10 : null,
    };
  });
}

/** Counts that look out of order; a warning only, renters carry over between months (RNT-FUN-001). */
export function implausible(c: Counts): Set<PlanStage> {
  const out = new Set<PlanStage>();
  const pairs: [PlanStage, PlanStage][] = [
    ['leads', 'prospects'],
    ['prospects', 'visited'],
    ['visited', 'offers'],
  ];
  for (const [more, less] of pairs) {
    const a = c[more],
      z = c[less];
    if (a != null && z != null && a < z) {
      out.add(more);
      out.add(less);
    }
  }
  return out;
}

/** Visited → Offered as the business reads it, and S&T → Offer as it is stored (RNT-FUN-008). */
export function visitedToOffered(sntOffer: number, depthGateValue: number): number {
  return sntOffer * depthGateValue;
}
export function sntOfferFrom(visitedOffered: number, depthGateValue: number): number {
  return depthGateValue > 0 ? Math.round((visitedOffered / depthGateValue) * 1e6) / 1e6 : 0;
}

/** Working days from `a` to `b` inclusive (same month), skipping the weekly off days. */
function workingBetween(a: string, b: string, weeklyOff: readonly number[]): number {
  let n = 0;
  for (let t = Date.parse(a); t <= Date.parse(b); t += 86400000)
    if (!weeklyOff.includes(new Date(t).getUTCDay())) n++;
  return n;
}

/**
 * How much of a person's month has gone, by working days (old app scPace): for the running
 * month, working days from their first day in the month to today ÷ their working days in the
 * month; 1 for a past month, 0 for a future one. `from` / `to` are their joining and leaving dates.
 */
export function paceFraction(
  month: string,
  today: string,
  weeklyOff: readonly number[],
  from: string | null = null,
  to: string | null = null,
): number {
  const first = `${month.slice(0, 7)}-01`;
  const [y, m] = first.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  if (today > last) return 1;
  if (today < first) return 0;
  const s = from && from > first ? from : first;
  const e = to && to < last ? to : last;
  if (s > e) return 0;
  const ws = workingBetween(s, e, weeklyOff);
  const upTo = today < e ? today : e;
  return ws && upTo >= s ? workingBetween(s, upTo, weeklyOff) / ws : 0;
}

/** Expected by today = plan × the fraction of the month gone, rounded (old app stages). */
export function expectedByToday(plan: Plan, fraction: number): Plan {
  const out = {} as Plan;
  for (const s of PLAN_STAGES) out[s] = Math.round(Math.round(plan[s] * fraction * 1e6) / 1e6);
  return out;
}
