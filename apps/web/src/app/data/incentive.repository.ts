import { inject, Injectable } from '@angular/core';
import { Benchmarks, CloserCounts, CountPlan, RevenuePlan } from '@keystone/rules';
import { Supabase } from '../core/supabase';
import { friendly, toBenchmarks } from './funnel.repository';

/** How a person is paid: Manager on the pod (pod), Sales Executive on own closings (revenue),
 *  Coordinator on points (count), or no incentive (none: a closer not in Pod Pay, D-022). */
export type PayKind = 'pod' | 'revenue' | 'count' | 'none';

/** One person's month for "My incentive" and "Where X stands" (specs 16 and 17). */
export interface IncentivePerson {
  rosterId: string;
  name: string;
  designation: string;
  seat: 'manager' | 'executive' | 'coordinator';
  mine: boolean;
  joinedOn: string;
  leftOn: string | null;
  /** Days on the roster ÷ days in the month. */
  share: number;
  kind: PayKind;
  revenuePlan: RevenuePlan | null;
  countPlan: CountPlan | null;
  depthGate: number;
  /** F for the levels: own fixed (executive) or Pod Pay (manager). */
  base: number | null;
  /** The same figure, only when the viewer may see it (R-4.1.12); null otherwise. */
  fixed: number | null;
  /** Managers in Pod Pay this month, who share the pod incentive equally. */
  managers: number;
  /** Brokerage (₹) or points; null before deal logging started. */
  value: number | null;
  /** A coordinator's monthly target x in force (carried forward); null when none is set. */
  x: number | null;
  depthVisited: number | null;
  depthSnt: number | null;
  /** A closer's own counts; null when none are typed. */
  counts: (CloserCounts & { updatedAt: string }) | null;
  deals: number | null;
  podDeals: number | null;
}

export interface IncentiveMonth {
  month: string;
  loggingStarted: boolean;
  benchmarks: Benchmarks;
  planningNetPerDeal: number;
  minimums: { activeOffers: number; hotProspects: number };
  people: IncentivePerson[];
}

type Raw = Record<string, any>;
const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

function toPerson(p: Raw): IncentivePerson {
  const plan = (p['plan'] ?? {}) as Raw;
  const seat = p['seat'] as IncentivePerson['seat'];
  const c = p['counts'] as Raw | null;
  return {
    rosterId: p['roster_id'],
    name: p['name'],
    designation: p['designation'] ?? '',
    seat,
    mine: !!p['mine'],
    joinedOn: String(p['joined_on']).slice(0, 10),
    leftOn: p['left_on'] ? String(p['left_on']).slice(0, 10) : null,
    share: Number(p['share'] ?? 1),
    kind: p['kind'],
    revenuePlan:
      seat === 'coordinator'
        ? null
        : {
            r1: Number(plan['r1']),
            r2: Number(plan['r2']),
            r3: Number(plan['r3']),
            bonus: Number(plan['bonus']),
            multiples: {
              threshold: Number(plan['multiples']?.threshold),
              target: Number(plan['multiples']?.target),
              excellent: Number(plan['multiples']?.excellent),
            },
          },
    countPlan:
      seat !== 'coordinator'
        ? null
        : {
            t: Number(plan['t']),
            excl: Number(plan['excl']),
            r1: Number(plan['r1']),
            bonus: Number(plan['bonus']),
            r2: Number(plan['r2']),
            r3: Number(plan['r3']),
            points: plan['points'] ?? undefined,
          },
    depthGate: Number(p['depth_gate'] ?? 5),
    base: num(p['base']),
    fixed: num(p['fixed']),
    managers: Number(p['managers'] ?? 1),
    value: num(p['value']),
    x: num(p['x']),
    depthVisited: num(p['depth_visited']),
    depthSnt: num(p['depth_snt']),
    counts: c
      ? {
          visited: num(c['visited']),
          snt: num(c['snt']),
          offers: num(c['offers']),
          active_offers: num(c['active_offers']),
          hot_prospects: num(c['hot_prospects']),
          updatedAt: String(c['updated_at'] ?? ''),
        }
      : null,
    deals: num(p['deals']),
    podDeals: num(p['pod_deals']),
  };
}

export function toIncentiveMonth(d: Raw): IncentiveMonth {
  const m = (d['minimums'] ?? {}) as Raw;
  return {
    month: String(d['month']).slice(0, 10),
    loggingStarted: !!d['logging_started'],
    benchmarks: toBenchmarks(d['benchmarks']),
    planningNetPerDeal: Number(d['planning_net_per_deal'] ?? 20000),
    minimums: {
      activeOffers: Number(m['active_offers'] ?? 2),
      hotProspects: Number(m['hot_prospects'] ?? 10),
    },
    people: ((d['people'] ?? []) as Raw[]).map(toPerson),
  };
}

/** Rentals incentives and the closers' own figures. The database decides who sees whom. */
@Injectable({ providedIn: 'root' })
export class IncentiveRepository {
  private readonly db = inject(Supabase).client;

  async month(teamId: string, month: string): Promise<IncentiveMonth | null> {
    const { data, error } = await this.db.rpc('rentals_incentive_month', {
      p_team: teamId,
      p_month: month,
    });
    if (error) throw error;
    return data ? toIncentiveMonth(data) : null;
  }

  /** A closer's own day-end counts (RNT-FUN-010): their own, or anyone's for an admin. */
  async saveCloserCounts(
    teamId: string,
    rosterId: string,
    month: string,
    c: CloserCounts,
  ): Promise<string | null> {
    const { error } = await this.db.rpc('rentals_save_closer_counts', {
      p_team: teamId,
      p_roster: rosterId,
      p_month: month,
      p_visited: c.visited,
      p_snt: c.snt,
      p_offers: c.offers,
      p_active_offers: c.active_offers,
      p_hot_prospects: c.hot_prospects,
    });
    return error ? friendly(error.message) : null;
  }

  /** A coordinator's monthly target x from a month on. Admins only. */
  async saveCoordinatorTarget(
    teamId: string,
    rosterId: string,
    fromMonth: string,
    x: number,
  ): Promise<string | null> {
    const { error } = await this.db.rpc('rentals_save_coordinator_target', {
      p_team: teamId,
      p_roster: rosterId,
      p_from_month: fromMonth,
      p_x: x,
    });
    return error ? friendly(error.message) : null;
  }
}
