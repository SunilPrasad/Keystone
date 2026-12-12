/**
 * The Rentals funnel plan (spec 12): the stages and benchmarks, the month plan worked back from
 * the target (RNT-FUN-004), the split between coordinators (RNT-FUN-005), what it takes
 * (RNT-FUN-006) and expected by today. Conversion and depth are in funnel-conversion.ts.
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
function roundUp(value: number): number {
  return Math.ceil(Math.round(value * 1e6) / 1e6);
}
const divide = (amount: number, by: number) => (by > 0 ? amount / by : 0);

/** The month plan worked back from the target line, every step rounded up (RNT-FUN-004). */
export function backSolve(
  target: number,
  netPerDeal: number,
  benchmarks: Benchmarks,
  depthGate: number,
): Plan {
  const rented = roundUp(divide(Math.max(0, target), netPerDeal));
  const offers = roundUp(divide(rented, benchmarks.offerDeal));
  const snt = roundUp(divide(offers, benchmarks.sntOffer));
  const visited = roundUp(divide(snt, depthGate));
  const prospects = roundUp(divide(visited, benchmarks.prospectVisited));
  const leads = roundUp(divide(prospects, benchmarks.leadProspect));
  const postings = roundUp(divide(leads, benchmarks.postingsLeads));
  return { postings, leads, prospects, visited, snt, offers, rented };
}

/** A closer's personal plan from their own Target level (RNT-FUN-010): visited, offers and deals. */
export function closerPlan(
  targetLevel: number,
  netPerDeal: number,
  benchmarks: Benchmarks,
  depthGate: number,
) {
  const plan = backSolve(targetLevel, netPerDeal, benchmarks, depthGate);
  return { visited: plan.visited, offers: plan.offers, deals: plan.rented };
}

/**
 * Each active coordinator's share of the plan as a fraction (RNT-FUN-005). `set` is the shares in
 * force as percentages by roster id, or null; with none, the plan splits equally.
 */
export function coordinatorShares(
  activeIds: readonly string[],
  set: Record<string, number> | null,
): Record<string, number> {
  const shares: Record<string, number> = {};
  const isSet = !!set && Object.keys(set).length > 0;
  for (const id of activeIds) {
    shares[id] = isSet ? (Number(set![id]) || 0) / 100 : 1 / activeIds.length;
  }
  return shares;
}

/** A coordinator's plan = the team plan step × their share, rounded up (RNT-FUN-005). */
export function splitPlan(plan: Plan, share: number): Plan {
  const coordinatorPlan = {} as Plan;
  for (const stage of PLAN_STAGES) {
    coordinatorPlan[stage] = share > 0 ? roundUp(plan[stage] * share) : 0;
  }
  return coordinatorPlan;
}

/** Shares typed as percentages must add up to 100 ± 0.5. */
export function sharesAddUp(percents: readonly number[]): boolean {
  return Math.abs(percents.reduce((total, percent) => total + percent, 0) - 100) <= 0.5;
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

/** Expected by today = plan × the fraction of the month gone, rounded (old app stages). */
export function expectedByToday(plan: Plan, fraction: number): Plan {
  const expected = {} as Plan;
  for (const stage of PLAN_STAGES) {
    expected[stage] = Math.round(Math.round(plan[stage] * fraction * 1e6) / 1e6);
  }
  return expected;
}
