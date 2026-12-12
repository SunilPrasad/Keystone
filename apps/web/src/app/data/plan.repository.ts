/**
 * The Rentals Plan tables (RNT-OV-004, RNT-TGT-001, RNT-TGT-004): roster rows and their fixed pay,
 * each month's target override and typed history, and the finance budget. Admins change them;
 * the database refuses anyone else and any change to a locked month.
 */
import { inject, Injectable } from '@angular/core';
import {
  changedTeamSettings,
  DEFAULT_TEAM_SETTINGS,
  TEAM_SETTING_KEYS,
  TeamSettings,
  Weekday,
} from '@keystone/rules';
import { Supabase } from '../core/supabase';
import { friendlyError, toNumber, toRequiredDay } from './convert';
import { Seat } from './rentals.repository';
import { SettingsRepository } from './settings.repository';

/** What an admin types for a roster row. */
export interface RosterInput {
  name: string;
  designation: string;
  seat: Seat;
  joinedOn: string;
  leftOn: string | null;
  inPodPay: boolean;
  canClose: boolean;
  memberId: string | null;
}

/** One month's own figures: the target override and, before deal logging, the history. */
export interface PlanMonth {
  month: string;
  targetOverride: number | null;
  historyBrokerage: number | null;
  historyRented: number | null;
}

@Injectable({ providedIn: 'root' })
export class PlanRepository {
  private readonly db = inject(Supabase).client;
  private readonly settings = inject(SettingsRepository);

  /** Adds a roster row (with its first fixed pay) or changes one; returns an error, or null. */
  async saveRosterRow(
    teamId: string,
    id: string | null,
    row: RosterInput,
    firstFixed: number | null,
  ): Promise<string | null> {
    const columns = {
      name: row.name.trim(),
      designation: row.designation.trim(),
      seat: row.seat,
      joined_on: row.joinedOn,
      left_on: row.leftOn,
      in_pod_pay: row.inPodPay,
      can_close: row.canClose,
      member_id: row.memberId,
    };
    if (id) {
      const { error } = await this.db.from('rentals_roster').update(columns).eq('id', id);
      return error ? rosterError(error.message) : null;
    }
    const { data, error } = await this.db
      .from('rentals_roster')
      .insert({ team_id: teamId, ...columns })
      .select('id')
      .single();
    if (error) return rosterError(error.message);
    if (firstFixed === null) return null;
    return this.savePay(teamId, data.id, `${row.joinedOn.slice(0, 7)}-01`, firstFixed);
  }

  /** Fixed pay from the 1st of a month on (RNT-OV-004, D-030). */
  async savePay(
    teamId: string,
    rosterId: string,
    fromMonth: string,
    fixed: number,
  ): Promise<string | null> {
    const { error } = await this.db
      .from('rentals_roster_pay')
      .upsert(
        { team_id: teamId, roster_id: rosterId, from_month: fromMonth, fixed },
        { onConflict: 'roster_id,from_month' },
      );
    return error ? friendlyError(error.message) : null;
  }

  /** The months with an override or typed history. */
  async months(teamId: string): Promise<PlanMonth[]> {
    const { data, error } = await this.db
      .from('rentals_months')
      .select('month, target_override, history_brokerage, history_rented')
      .eq('team_id', teamId)
      .order('month');
    if (error) throw error;
    return (data ?? []).map((row) => ({
      month: toRequiredDay(row.month),
      targetOverride: toNumber(row.target_override),
      historyBrokerage: toNumber(row.history_brokerage),
      historyRented: toNumber(row.history_rented),
    }));
  }

  async saveMonth(teamId: string, month: PlanMonth): Promise<string | null> {
    const { error } = await this.db.from('rentals_months').upsert(
      {
        team_id: teamId,
        month: month.month,
        target_override: month.targetOverride,
        history_brokerage: month.historyBrokerage,
        history_rented: month.historyRented,
      },
      { onConflict: 'team_id,month' },
    );
    return error ? friendlyError(error.message) : null;
  }

  /** The finance budget for a month (admins only, RNT-TGT-004). */
  async saveBudget(teamId: string, month: string, amount: number): Promise<string | null> {
    const { error } = await this.db
      .from('rentals_budgets')
      .upsert({ team_id: teamId, month, amount }, { onConflict: 'team_id,month' });
    return error ? friendlyError(error.message) : null;
  }

  /** The team settings in force for a month, over the defaults (CFG-003, CFG-004). */
  async teamSettings(teamId: string, month: string): Promise<TeamSettings> {
    const read = <T>(key: keyof TeamSettings) =>
      this.settings.inForce<T>(teamId, TEAM_SETTING_KEYS[key], month);
    const [weeklyOff, logging, netPerDeal, envelope, allDeals, totals, individual] =
      await Promise.all([
        read<number[]>('weeklyOff'),
        read<{ month?: string }>('dealLoggingStart'),
        read<{ amount?: number }>('planningNetPerDeal'),
        read<{ percent?: number }>('envelopePercent'),
        read<{ on?: boolean }>('managerSeesAllDeals'),
        read<{ on?: boolean }>('managerSeesSalaryTotals'),
        read<{ on?: boolean }>('managerSeesIndividualPay'),
      ]);
    const d = DEFAULT_TEAM_SETTINGS;
    return {
      weeklyOff: (weeklyOff ?? d.weeklyOff) as Weekday[],
      dealLoggingStart: logging?.month ? toRequiredDay(logging.month) : d.dealLoggingStart,
      planningNetPerDeal: netPerDeal?.amount ?? d.planningNetPerDeal,
      envelopePercent: envelope?.percent ?? d.envelopePercent,
      managerSeesAllDeals: allDeals?.on ?? d.managerSeesAllDeals,
      managerSeesSalaryTotals: totals?.on ?? d.managerSeesSalaryTotals,
      managerSeesIndividualPay: individual?.on ?? d.managerSeesIndividualPay,
    };
  }

  /** Saves the settings that changed, from a month on (PLT-012). */
  async saveTeamSettings(
    teamId: string,
    fromMonth: string,
    before: TeamSettings,
    after: TeamSettings,
  ): Promise<string | null> {
    for (const key of changedTeamSettings(before, after)) {
      const problem = await this.settings.save(
        teamId,
        TEAM_SETTING_KEYS[key],
        fromMonth,
        settingValue(key, after),
      );
      if (problem) return problem;
    }
    return null;
  }
}

function rosterError(message: string): string {
  if (/pod_pay_seats/.test(message))
    return 'Only a Manager or a Sales Executive can be in Pod Pay.';
  if (/left_on/.test(message)) return 'The leaving date cannot be before the joining date.';
  return friendlyError(message);
}

/** The stored shape of each team setting (as the database reads it). */
function settingValue(key: keyof TeamSettings, settings: TeamSettings): unknown {
  switch (key) {
    case 'weeklyOff':
      return settings.weeklyOff;
    case 'dealLoggingStart':
      return { month: settings.dealLoggingStart };
    case 'planningNetPerDeal':
      return { amount: settings.planningNetPerDeal };
    case 'envelopePercent':
      return { percent: settings.envelopePercent };
    default:
      return { on: settings[key] };
  }
}
