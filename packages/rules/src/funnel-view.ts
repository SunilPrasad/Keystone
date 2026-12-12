/**
 * A month of the Rentals funnel, worked out for the screens (spec 12): the team's counts and
 * plan, conversion, depth and what it takes, and the same for each coordinator. Pure.
 */
import {
  backSolve,
  Benchmarks,
  coordinatorShares,
  Counts,
  Need,
  Plan,
  PlanStage,
  splitPlan,
  whatItTakes,
} from './funnel';
import {
  conversion,
  DepthGate,
  depthGate,
  depthOf,
  implausible,
  Step,
  weakestStep,
} from './funnel-conversion';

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
  gate: DepthGate;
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

/** The sum of the counts entered; null when none is. */
const sumEntered = (counts: (number | null)[]) =>
  counts.some((count) => count != null)
    ? counts.reduce<number>((total, count) => total + (count ?? 0), 0)
    : null;

function funnelPart(counts: Counts, plan: Plan, input: FunnelInput): FunnelPart {
  const steps = conversion(counts, input.benchmarks);
  const depth = depthOf(counts.snt, counts.visited);
  return {
    counts,
    plan,
    steps,
    weakest: weakestStep(steps),
    depth,
    gate: depthGate(depth, input.depthGate),
    takes: input.workingDaysLeft == null ? null : whatItTakes(plan, counts, input.workingDaysLeft),
  };
}

export function funnelView(input: FunnelInput): FunnelView {
  const coordinators = input.coordinators;
  const counts: Counts = {
    postings: input.team.postings,
    leads: input.team.leads,
    prospects: input.team.prospects,
    visited: sumEntered(coordinators.map((c) => c.visited)),
    snt: sumEntered(coordinators.map((c) => c.snt)),
    offers: sumEntered(coordinators.map((c) => c.offers)),
    rented: input.rentedOwn,
  };
  const plan = backSolve(input.target, input.netPerDeal, input.benchmarks, input.depthGate);
  const shares = coordinatorShares(
    coordinators.filter((c) => c.active).map((c) => c.id),
    input.shares,
  );
  return {
    team: {
      ...funnelPart(counts, plan, input),
      scheduled: input.team.scheduled,
      flagged: implausible(counts),
    },
    agr: {
      visited: sumEntered(coordinators.map((c) => c.agrVisited)),
      snt: sumEntered(coordinators.map((c) => c.agrSnt)),
      offers: sumEntered(coordinators.map((c) => c.agrOffers)),
      rented: input.agrRented,
    },
    coordinators: coordinators.map((c) => {
      const share = shares[c.id] ?? 0;
      const own: Counts = { visited: c.visited, snt: c.snt, offers: c.offers, rented: c.rentedOwn };
      return {
        ...funnelPart(own, splitPlan(plan, share), input),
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
    unassigned: input.unassigned,
  };
}
