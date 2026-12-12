import { inject, Injectable } from '@angular/core';
import { Zone } from '@keystone/rules';
import { Supabase } from '../core/supabase';

/** One month of the team, as the database works it out (RNT-TGT-001 to RNT-TGT-005). */
export interface MonthSummary {
  month: string;
  today: string;
  loggingStarted: boolean;
  brokerage: number;
  rented: number;
  target: number;
  targetSource: 'override' | 'pod';
  targetMultiple: number;
  zone: Zone | null;
  targetReached: boolean;
  weeklyOff: number[];
  planningNetPerDeal: number;
  /** Only for those who may see salary totals. */
  podPay: number | null;
  levels: { threshold: number; target: number; excellent: number } | null;
}

export type Seat = 'manager' | 'executive' | 'coordinator' | 'none';

export interface RosterRow {
  id: string;
  name: string;
  designation: string;
  seat: Seat;
  joinedOn: string;
  leftOn: string | null;
  inPodPay: boolean;
  canClose: boolean;
  /** Fixed pay by month, newest first; empty when the reader may not see pay. */
  pay: { fromMonth: string; fixed: number }[];
}

export interface Deal {
  id: string;
  property: string;
  renter: string | null;
  dealType: string;
  closerId: string;
  coordinatorId: string | null;
  gross: number;
  share: number;
  net: number;
  dealDate: string;
  status: 'open' | 'collected';
  collectedOn: string | null;
  moveIn: string;
  maintenanceDone: string | null;
  paperworkDone: string | null;
  zohoRef: string | null;
}

export type DealInput = Omit<Deal, 'id' | 'net'>;

export interface DealType {
  name: string;
  share: number;
  noBrokerage: boolean;
}

const DEAL_COLUMNS =
  'id, property, renter, deal_type, closer_id, coordinator_id, gross, share, net, deal_date, status, collected_on, move_in, maintenance_done, paperwork_done, zoho_ref';

type DealRow = {
  id: string;
  property: string;
  renter: string | null;
  deal_type: string;
  closer_id: string;
  coordinator_id: string | null;
  gross: number;
  share: number | string;
  net: number;
  deal_date: string;
  status: 'open' | 'collected';
  collected_on: string | null;
  move_in: string;
  maintenance_done: string | null;
  paperwork_done: string | null;
  zoho_ref: string | null;
};

function toDeal(r: DealRow): Deal {
  return {
    id: r.id,
    property: r.property,
    renter: r.renter,
    dealType: r.deal_type,
    closerId: r.closer_id,
    coordinatorId: r.coordinator_id,
    gross: r.gross,
    share: Number(r.share),
    net: r.net,
    dealDate: r.deal_date,
    status: r.status,
    collectedOn: r.collected_on,
    moveIn: r.move_in,
    maintenanceDone: r.maintenance_done,
    paperworkDone: r.paperwork_done,
    zohoRef: r.zoho_ref,
  };
}

function toRow(d: DealInput) {
  return {
    property: d.property.trim(),
    renter: d.renter?.trim() || null,
    deal_type: d.dealType,
    closer_id: d.closerId,
    coordinator_id: d.coordinatorId,
    gross: d.gross,
    share: d.share,
    deal_date: d.dealDate,
    status: d.status,
    collected_on: d.collectedOn,
    move_in: d.moveIn,
    maintenance_done: d.maintenanceDone,
    paperwork_done: d.paperworkDone,
    zoho_ref: d.zohoRef?.trim() || null,
  };
}

function nextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
}

/** Rentals tables and functions. Row-level security decides what each person gets. */
@Injectable({ providedIn: 'root' })
export class RentalsRepository {
  private readonly db = inject(Supabase).client;

  async monthSummary(teamId: string, month: string): Promise<MonthSummary | null> {
    const { data, error } = await this.db.rpc('rentals_month_summary', {
      p_team: teamId,
      p_month: month,
    });
    if (error) throw error;
    if (!data) return null;
    return {
      month: data.month,
      today: data.today,
      loggingStarted: data.logging_started,
      brokerage: data.brokerage,
      rented: data.rented,
      target: data.target,
      targetSource: data.target_source,
      targetMultiple: Number(data.target_multiple),
      zone: data.zone,
      targetReached: data.target_reached,
      weeklyOff: data.weekly_off ?? [2],
      planningNetPerDeal: data.planning_net_per_deal,
      podPay: data.pod_pay ?? null,
      levels: data.levels ?? null,
    };
  }

  /** Finance budget by month (YYYY-MM-01 → amount). Admins only; others get an empty map (RNT-TGT-004). */
  async budgets(teamId: string): Promise<Map<string, number>> {
    const { data, error } = await this.db
      .from('rentals_budgets')
      .select('month, amount')
      .eq('team_id', teamId);
    if (error) throw error;
    return new Map((data ?? []).map((b) => [String(b.month).slice(0, 10), b.amount]));
  }

  async roster(teamId: string): Promise<RosterRow[]> {
    const [rows, pay] = await Promise.all([
      this.db
        .from('rentals_roster')
        .select('id, name, designation, seat, joined_on, left_on, in_pod_pay, can_close')
        .eq('team_id', teamId)
        .order('joined_on'),
      this.db
        .from('rentals_roster_pay')
        .select('roster_id, from_month, fixed')
        .eq('team_id', teamId)
        .order('from_month', { ascending: false }),
    ]);
    if (rows.error) throw rows.error;
    if (pay.error) throw pay.error;
    return (rows.data ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      designation: r.designation,
      seat: r.seat,
      joinedOn: r.joined_on,
      leftOn: r.left_on,
      inPodPay: r.in_pod_pay,
      canClose: r.can_close,
      pay: (pay.data ?? [])
        .filter((p) => p.roster_id === r.id)
        .map((p) => ({ fromMonth: p.from_month, fixed: p.fixed })),
    }));
  }

  /** The month's deals, and Open deals of earlier months (RNT-DEAL-006). */
  async deals(teamId: string, month: string): Promise<{ month: Deal[]; carried: Deal[] }> {
    const [inMonth, carried] = await Promise.all([
      this.db
        .from('rentals_deals')
        .select(DEAL_COLUMNS)
        .eq('team_id', teamId)
        .gte('deal_date', month)
        .lt('deal_date', nextMonth(month))
        .order('deal_date', { ascending: false }),
      this.db
        .from('rentals_deals')
        .select(DEAL_COLUMNS)
        .eq('team_id', teamId)
        .lt('deal_date', month)
        .eq('status', 'open')
        .order('deal_date'),
    ]);
    if (inMonth.error) throw inMonth.error;
    if (carried.error) throw carried.error;
    return {
      month: (inMonth.data as DealRow[]).map(toDeal),
      carried: (carried.data as DealRow[]).map(toDeal),
    };
  }

  async dealTypes(teamId: string, month: string): Promise<DealType[]> {
    const { data, error } = await this.db.rpc('setting_in_force', {
      p_team: teamId,
      p_key: 'rentals.deal_types',
      p_month: month,
    });
    if (error) throw error;
    return ((data ?? []) as { name: string; share: number; no_brokerage?: boolean }[]).map((t) => ({
      name: t.name,
      share: t.share,
      noBrokerage: !!t.no_brokerage,
    }));
  }

  async readyDays(teamId: string, month: string): Promise<number> {
    const { data } = await this.db.rpc('setting_in_force', {
      p_team: teamId,
      p_key: 'rentals.movein_ready_days',
      p_month: month,
    });
    return (data as { days?: number } | null)?.days ?? 3;
  }

  /** Saves a deal; returns an error to show, or null. */
  async saveDeal(teamId: string, id: string | null, deal: DealInput): Promise<string | null> {
    const row = toRow(deal);
    const { error } = id
      ? await this.db.from('rentals_deals').update(row).eq('id', id)
      : await this.db.from('rentals_deals').insert({ team_id: teamId, ...row });
    return error ? friendly(error.message) : null;
  }

  async deleteDeal(id: string): Promise<string | null> {
    const { error } = await this.db.rpc('soft_delete', { p_table: 'rentals_deals', p_id: id });
    return error ? friendly(error.message) : null;
  }
}

/** Database messages that are already written for people pass through; others get a plain line. */
function friendly(message: string): string {
  if (/row-level security|permission denied/.test(message)) return 'You may not save this.';
  if (/move_in_not_before_deal/.test(message))
    return 'The move-in date cannot be before the deal date.';
  if (/status_matches_collected/.test(message)) return 'Status and collected date do not agree.';
  return message;
}
