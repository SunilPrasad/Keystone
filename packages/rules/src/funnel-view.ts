/**
 * A month of the Rentals funnel, worked out for the screens (spec 12): the team's counts and
 * plan, conversion, depth and what it takes, and the same for each coordinator. Pure.
 */
import {
  backSolve,
  Benchmarks,
  conversion,
  coordinatorShares,
  Counts,
  depthGate,
  depthOf,
  implausible,
  Need,
  Plan,
  PlanStage,
  splitPlan,
  Step,
  weakestStep,
  whatItTakes,
} from './funnel';

export interface FunnelCoordinatorInput {
  id: string;
  name: string;
  active: boolean;
  mine: boolean;
  hasCounts: boolean;
  visited: number | null;
  snt: number | null;
  offers: number | null;
  agrVisited: number | null;
  agrSnt: number | null;
  agrOffers: number | null;
  rentedOwn: number | null;
  agrRented: number | null;
  points: number | null;
}

export interface FunnelInput {
  target: number;
  netPerDeal: number;
  benchmarks: Benchmarks;
  depthGate: number;
  team: {
    postings: number | null;
    leads: number | null;
    prospects: number | null;
    scheduled: number | null;
  };
  rentedOwn: number;
  agrRented: number;
  unassigned: number;
  coordinators: readonly FunnelCoordinatorInput[];
  shares: Record<string, number> | null;
  /** Working days left in the running month; null for any other month (RNT-FUN-006). */
  workingDaysLeft: number | null;
}

export interface FunnelPart {
  counts: Counts;
  plan: Plan;
  steps: Step[];
  weakest: Step | null;
  depth: number | null;
  gate: { open: boolean; text: string };
  /** Running month only. */
  takes: Need[] | null;
}

export interface CoordinatorView extends FunnelPart {
  id: string;
  name: string;
  active: boolean;
  mine: boolean;
  hasCounts: boolean;
  /** Fraction of the team plan. */
  share: number;
  agr: { visited: number | null; snt: number | null; offers: number | null; rented: number | null };
  points: number | null;
}

export interface FunnelView {
  team: FunnelPart & { scheduled: number | null; flagged: Set<PlanStage> };
  agr: { visited: number | null; snt: number | null; offers: number | null; rented: number };
  coordinators: CoordinatorView[];
  unassigned: number;
}

const sum = (xs: (number | null)[]) =>
  xs.some((x) => x != null) ? xs.reduce<number>((t, x) => t + (x ?? 0), 0) : null;

function part(counts: Counts, plan: Plan, i: FunnelInput): FunnelPart {
  const steps = conversion(counts, i.benchmarks);
  const depth = depthOf(counts.snt, counts.visited);
  return {
    counts,
    plan,
    steps,
    weakest: weakestStep(steps),
    depth,
    gate: depthGate(depth, i.depthGate),
    takes: i.workingDaysLeft == null ? null : whatItTakes(plan, counts, i.workingDaysLeft),
  };
}

export function funnelView(i: FunnelInput): FunnelView {
  const cs = i.coordinators;
  const counts: Counts = {
    postings: i.team.postings,
    leads: i.team.leads,
    prospects: i.team.prospects,
    visited: sum(cs.map((c) => c.visited)),
    snt: sum(cs.map((c) => c.snt)),
    offers: sum(cs.map((c) => c.offers)),
    rented: i.rentedOwn,
  };
  const plan = backSolve(i.target, i.netPerDeal, i.benchmarks, i.depthGate);
  const shares = coordinatorShares(
    cs.filter((c) => c.active).map((c) => c.id),
    i.shares,
  );
  return {
    team: { ...part(counts, plan, i), scheduled: i.team.scheduled, flagged: implausible(counts) },
    agr: {
      visited: sum(cs.map((c) => c.agrVisited)),
      snt: sum(cs.map((c) => c.agrSnt)),
      offers: sum(cs.map((c) => c.agrOffers)),
      rented: i.agrRented,
    },
    coordinators: cs.map((c) => {
      const share = shares[c.id] ?? 0;
      const own: Counts = { visited: c.visited, snt: c.snt, offers: c.offers, rented: c.rentedOwn };
      return {
        ...part(own, splitPlan(plan, share), i),
        id: c.id,
        name: c.name,
        active: c.active,
        mine: c.mine,
        hasCounts: c.hasCounts,
        share,
        agr: { visited: c.agrVisited, snt: c.agrSnt, offers: c.agrOffers, rented: c.agrRented },
        points: c.points,
      };
    }),
    unassigned: i.unassigned,
  };
}
