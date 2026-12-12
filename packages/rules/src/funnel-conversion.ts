/**
 * Rentals funnel conversion (spec 12): each step against its benchmark (RNT-FUN-003), display
 * depth and its warning-only gate (RNT-FUN-007), counts out of order (RNT-FUN-001) and the
 * Visited → Offered benchmark as the business reads it (RNT-FUN-008).
 */
import { Benchmarks, Counts, PlanStage } from './funnel';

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
export function conversion(counts: Counts, benchmarks: Benchmarks): Step[] {
  const count = (stage: PlanStage) => Number(counts[stage]) || 0;
  const step = (
    key: string,
    label: string,
    from: PlanStage,
    to: PlanStage,
    bench: number,
    times = false,
  ): Step => {
    const actual = count(from) > 0 ? count(to) / count(from) : null;
    const ratio = actual === null || !(bench > 0) ? null : actual / bench;
    return { key, label, actual, bench, ratio, tone: ratio === null ? null : toneOf(ratio), times };
  };
  return [
    step('postings', 'Postings → Leads', 'postings', 'leads', benchmarks.postingsLeads, true),
    step('leads', 'Lead → Prospect', 'leads', 'prospects', benchmarks.leadProspect),
    step('prospects', 'Prospect → Visited', 'prospects', 'visited', benchmarks.prospectVisited),
    step('snt', 'S&T → Offer', 'snt', 'offers', benchmarks.sntOffer),
    step('offers', 'Offer → Rented', 'offers', 'rented', benchmarks.offerDeal),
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
export interface DepthGate {
  isOpen: boolean;
  gate: number;
}
export function depthGate(depth: number | null, gate: number): DepthGate {
  return { isOpen: depth === null || depth >= gate, gate };
}

/** Counts that look out of order; a warning only, renters carry over between months (RNT-FUN-001). */
export function implausible(counts: Counts): Set<PlanStage> {
  const flagged = new Set<PlanStage>();
  const pairs: [PlanStage, PlanStage][] = [
    ['leads', 'prospects'],
    ['prospects', 'visited'],
    ['visited', 'offers'],
  ];
  for (const [more, less] of pairs) {
    const larger = counts[more];
    const smaller = counts[less];
    if (larger != null && smaller != null && larger < smaller) {
      flagged.add(more);
      flagged.add(less);
    }
  }
  return flagged;
}

/** Visited → Offered as the business reads it, and S&T → Offer as it is stored (RNT-FUN-008). */
export function visitedToOffered(sntOffer: number, depthGateValue: number): number {
  return sntOffer * depthGateValue;
}
export function sntOfferFrom(visitedOffered: number, depthGateValue: number): number {
  return depthGateValue > 0 ? Math.round((visitedOffered / depthGateValue) * 1e6) / 1e6 : 0;
}
