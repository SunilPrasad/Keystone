import { inject, Injectable } from '@angular/core';
import { Benchmarks, DEFAULT_BENCHMARKS, PostingsMonthInput } from '@keystone/rules';
import { Supabase } from '../core/supabase';

/** The team's own counts for a month (RNT-FUN-001). Null = not entered. */
export interface TeamCounts {
  postings: number | null;
  leads: number | null;
  prospects: number | null;
  scheduled: number | null;
  verified: boolean;
  entered: boolean;
}

/** One coordinator's month: their own counts and the deals credited to them (RNT-FUN-002). */
export interface CoordinatorMonth {
  rosterId: string;
  name: string;
  active: boolean;
  /** The signed-in person's own roster row. */
  mine: boolean;
  hasCounts: boolean;
  visited: number | null;
  snt: number | null;
  offers: number | null;
  agrVisited: number | null;
  agrSnt: number | null;
  agrOffers: number | null;
  /** Null before deal logging started. */
  rentedOwn: number | null;
  agrRented: number | null;
  points: number | null;
}

export interface FunnelMonth {
  month: string;
  loggingStarted: boolean;
  team: TeamCounts;
  /** The team's deals that are not agent types (history rented before logging). */
  rentedOwn: number;
  agrRented: number;
  unassigned: number;
  coordinators: CoordinatorMonth[];
  /** Shares in force, percent by roster id; null = split equally. */
  shares: Record<string, number> | null;
  benchmarks: Benchmarks;
  depthGate: number;
}

export interface CoordinatorCountsInput {
  visited: number | null;
  snt: number | null;
  offers: number | null;
  agrVisited: number | null;
  agrSnt: number | null;
  agrOffers: number | null;
}

/** The team's postings balance up to a month (RNT-FUN-009). start null = not started. */
export interface PostingsMonths {
  start: string | null;
  months: PostingsMonthInput[];
}

type Raw = Record<string, any>;

export function toBenchmarks(b: Raw | null): Benchmarks {
  const d = DEFAULT_BENCHMARKS;
  const n = (v: unknown, x: number) => (v == null ? x : Number(v));
  return {
    postingsLeads: n(b?.['postings_leads'], d.postingsLeads),
    leadProspect: n(b?.['lead_prospect'], d.leadProspect),
    prospectVisited: n(b?.['prospect_visited'], d.prospectVisited),
    sntOffer: n(b?.['snt_offer'], d.sntOffer),
    offerDeal: n(b?.['offer_deal'], d.offerDeal),
    bandLow: n(b?.['band_low'], d.bandLow),
    bandHigh: n(b?.['band_high'], d.bandHigh),
  };
}

function toMonth(d: Raw): FunnelMonth {
  const t = d['team'] ?? {};
  return {
    month: String(d['month']).slice(0, 10),
    loggingStarted: !!d['logging_started'],
    team: {
      postings: t.postings,
      leads: t.leads,
      prospects: t.prospects,
      scheduled: t.scheduled,
      verified: !!t.verified,
      entered: !!t.entered,
    },
    rentedOwn: d['rented_own'] ?? 0,
    agrRented: d['agr_rented'] ?? 0,
    unassigned: d['unassigned'] ?? 0,
    coordinators: ((d['coordinators'] ?? []) as Raw[]).map((c) => ({
      rosterId: c['roster_id'],
      name: c['name'],
      active: !!c['active'],
      mine: !!c['mine'],
      hasCounts: !!c['has_counts'],
      visited: c['visited'],
      snt: c['snt'],
      offers: c['offers'],
      agrVisited: c['agr_visited'],
      agrSnt: c['agr_snt'],
      agrOffers: c['agr_offers'],
      rentedOwn: c['rented_own'],
      agrRented: c['agr_rented'],
      points: c['points'] == null ? null : Number(c['points']),
    })),
    shares: d['shares']
      ? Object.fromEntries(Object.entries(d['shares'] as Raw).map(([k, v]) => [k, Number(v)]))
      : null,
    benchmarks: toBenchmarks(d['benchmarks']),
    depthGate: Number(d['depth_gate'] ?? 5),
  };
}

/** Rentals funnel: counts, shares and benchmarks (spec 12). The database decides who may save what. */
@Injectable({ providedIn: 'root' })
export class FunnelRepository {
  private readonly db = inject(Supabase).client;

  /** The month's funnel, or null for those who may not see it. */
  async month(teamId: string, month: string): Promise<FunnelMonth | null> {
    const { data, error } = await this.db.rpc('rentals_funnel_month', {
      p_team: teamId,
      p_month: month,
    });
    if (error) throw error;
    return data ? toMonth(data) : null;
  }

  async saveTeamCounts(
    teamId: string,
    month: string,
    c: Omit<TeamCounts, 'entered'>,
  ): Promise<string | null> {
    const { error } = await this.db.rpc('rentals_save_team_counts', {
      p_team: teamId,
      p_month: month,
      p_postings: c.postings,
      p_leads: c.leads,
      p_prospects: c.prospects,
      p_scheduled: c.scheduled,
      p_verified: c.verified,
    });
    return error ? friendly(error.message) : null;
  }

  async saveCoordinatorCounts(
    teamId: string,
    rosterId: string,
    month: string,
    c: CoordinatorCountsInput,
  ): Promise<string | null> {
    const { error } = await this.db.rpc('rentals_save_coordinator_counts', {
      p_team: teamId,
      p_roster: rosterId,
      p_month: month,
      p_visited: c.visited,
      p_snt: c.snt,
      p_offers: c.offers,
      p_agr_visited: c.agrVisited,
      p_agr_snt: c.agrSnt,
      p_agr_offers: c.agrOffers,
    });
    return error ? friendly(error.message) : null;
  }

  /** The postings balance up to a month, or null for those who may not see it. */
  async postings(teamId: string, to: string): Promise<PostingsMonths | null> {
    const { data, error } = await this.db.rpc('rentals_postings_months', {
      p_team: teamId,
      p_to: to,
    });
    if (error) throw error;
    if (!data) return null;
    return {
      start: data.start ? String(data.start).slice(0, 10) : null,
      months: ((data.months ?? []) as Raw[]).map((m) => ({
        month: String(m['month']).slice(0, 10),
        opening: m['opening'] ?? null,
        added: Number(m['added'] ?? 0),
        used: m['used'] ?? null,
      })),
    };
  }

  /** A month's opening (only the month that starts the balance) and postings added. */
  async savePostingsBalance(
    teamId: string,
    month: string,
    opening: number | null,
    added: number | null,
  ): Promise<string | null> {
    const { error } = await this.db.rpc('rentals_save_postings_balance', {
      p_team: teamId,
      p_month: month,
      p_opening: opening,
      p_added: added,
    });
    return error ? friendly(error.message) : null;
  }

  /** Shares from a month on, percent by roster id; an empty object returns to an equal split. */
  async saveShares(
    teamId: string,
    fromMonth: string,
    shares: Record<string, number>,
  ): Promise<string | null> {
    const { error } = await this.db.rpc('rentals_save_shares', {
      p_team: teamId,
      p_from_month: fromMonth,
      p_shares: shares,
    });
    return error ? friendly(error.message) : null;
  }

  /** Benchmarks from a month on (RNT-FUN-008, PLT-012). Admins only. */
  async saveBenchmarks(teamId: string, fromMonth: string, b: Benchmarks): Promise<string | null> {
    const value = {
      postings_leads: b.postingsLeads,
      lead_prospect: b.leadProspect,
      prospect_visited: b.prospectVisited,
      snt_offer: b.sntOffer,
      offer_deal: b.offerDeal,
      band_low: b.bandLow,
      band_high: b.bandHigh,
    };
    const { data: existing } = await this.db
      .from('settings')
      .select('version')
      .eq('team_id', teamId)
      .eq('key', 'rentals.benchmarks')
      .eq('from_month', fromMonth)
      .maybeSingle();
    const { error } = await this.db.rpc('save_setting', {
      p_team: teamId,
      p_key: 'rentals.benchmarks',
      p_from_month: fromMonth,
      p_value: value,
      p_expected_version: existing?.version ?? null,
    });
    return error ? friendly(error.message) : null;
  }
}

export function friendly(message: string): string {
  if (/row-level security|permission denied/.test(message)) return 'You may not save this.';
  if (/invalid input syntax for type integer/.test(message))
    return 'Whole numbers only (0, 1, 2 …).';
  if (/_check"/.test(message)) return 'Counts must be whole numbers, 0 or more.';
  return message;
}
