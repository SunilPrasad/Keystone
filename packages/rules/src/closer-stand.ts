/**
 * "Where <person> stands" (spec 17, RNT-HOME-001; SRS §3.4 part 2; old app closer_stand.js):
 * a Sales Executive's or Manager's own activity and pipeline against their own month plan.
 * Pace figures are green or red; depth, active offers and hot prospects are green or amber (a
 * warning, never a hold, D-020); a figure with no target is grey. Figures only; the screen
 * writes the words.
 */

export interface CloserCounts {
  visited: number | null;
  snt: number | null;
  offers: number | null;
  activeOffers: number | null;
  hotProspects: number | null;
}

export interface CloserStandInput {
  /** The person's own day-end counts, or null when nothing is typed for the month. */
  counts: CloserCounts | null;
  /** The month plan worked back from their own Target level. */
  plan: { visited: number; offers: number; deals: number };
  depthGate: number;
  minimums: { activeOffers: number; hotProspects: number };
  /** Deals they closed in the month; null before deal logging started. */
  deals: number | null;
  /** Share of the month's working days gone (1 for a past month). */
  fraction: number;
}

/** ok = green, bad = red, warn = amber, na = grey (no target, or not known), '' = nothing typed. */
export type StandState = 'ok' | 'bad' | 'warn' | 'na' | '';

export interface PaceFigure {
  done: number | null;
  /** Expected by today in the running month; the month target in a past month. */
  expected: number;
  target: number;
  /** done − expected; null when either is missing. */
  gap: number | null;
  state: StandState;
}
export interface DepthFigure {
  value: number | null;
  snt: number | null;
  visited: number | null;
  gate: number;
  state: StandState;
}
export interface NowFigure {
  now: number | null;
  minimum: number;
  state: StandState;
}
export interface CloserStanding {
  visited: PaceFigure;
  offers: PaceFigure;
  depth: DepthFigure;
  activeOffers: NowFigure;
  hotProspects: NowFigure;
  deals: PaceFigure;
}

/** Expected by today = round(month target × fraction of working days gone). */
export function expectedBy(target: number, fraction: number): number {
  return Math.round(Math.round(target * fraction * 1e6) / 1e6);
}

export function closerStanding(input: CloserStandInput): CloserStanding {
  const counts = input.counts;
  const visited = counts?.visited ?? null;
  const snt = counts?.snt ?? null;
  const depth = visited && snt !== null ? snt / visited : null;
  return {
    visited: paceFigure(counts ? visited : null, input.plan.visited, input.fraction),
    offers: paceFigure(counts?.offers ?? null, input.plan.offers, input.fraction),
    depth: {
      value: depth,
      snt,
      visited,
      gate: input.depthGate,
      state: depth === null ? 'na' : depth >= input.depthGate ? 'ok' : 'warn',
    },
    activeOffers: nowFigure(counts?.activeOffers ?? null, input.minimums.activeOffers),
    hotProspects: nowFigure(counts?.hotProspects ?? null, input.minimums.hotProspects),
    deals: dealsFigure(input.deals, input.plan.deals, input.fraction),
  };
}

function paceFigure(done: number | null, target: number, fraction: number): PaceFigure {
  const expected = target > 0 ? expectedBy(target, fraction) : 0;
  if (!(target > 0)) return { done, expected, target, gap: null, state: 'na' };
  if (done === null) return { done, expected, target, gap: null, state: '' };
  const gap = done - expected;
  return { done, expected, target, gap, state: gap >= 0 ? 'ok' : 'bad' };
}

/** Deals are known from the deal log, so "not known" (before logging) is grey, not blank. */
function dealsFigure(deals: number | null, target: number, fraction: number): PaceFigure {
  const figure = paceFigure(deals, target, fraction);
  return deals === null ? { ...figure, state: 'na' } : figure;
}

function nowFigure(now: number | null, minimum: number): NowFigure {
  return { now, minimum, state: now === null ? 'na' : now >= minimum ? 'ok' : 'warn' };
}
