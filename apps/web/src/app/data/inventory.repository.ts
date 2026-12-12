/**
 * Rentals inventory records (spec 14): vacancies, their activity log and the team's inventory
 * settings (CFG-008). Who may read or change each is decided by the database (RNT-INV-008).
 */
import { inject, Injectable } from '@angular/core';
import { ActivityKind, DEFAULT_INVENTORY_SETTINGS, InventorySettings } from '@keystone/rules';
import { Supabase } from '../core/supabase';
import { friendlyError, Raw, toDay, toRequiredDay } from './convert';
import { SettingsRepository } from './settings.repository';

export const INVENTORY_SETTING_KEY = 'rentals.inventory';

export interface Vacancy {
  id: string;
  ivNo: string;
  property: string;
  landlord: string;
  source: 'MV' | 'IV';
  noticeFromRenter: string | null;
  vacantFrom: string;
  presentableOn: string | null;
  rentedOn: string | null;
  expectedRent: number | null;
  released: boolean;
  empRosterId: string | null;
  planText: string;
  planOwner: string;
  planNextAction: string | null;
}

export type VacancyInput = Omit<Vacancy, 'id'>;

export interface Activity {
  id: string;
  vacancyId: string;
  kind: ActivityKind;
  /** ISO time. */
  occurredAt: string;
  summary: string;
  portals: string[];
  renterName: string | null;
  offerRent: number | null;
  createdBy: string | null;
}

export type ActivityInput = Omit<Activity, 'id' | 'createdBy'>;

@Injectable({ providedIn: 'root' })
export class InventoryRepository {
  private readonly db = inject(Supabase).client;
  private readonly settings = inject(SettingsRepository);

  async vacancies(teamId: string): Promise<Vacancy[]> {
    const { data, error } = await this.db
      .from('rentals_vacancies')
      .select(
        'id, iv_no, property, landlord, source, notice_from_renter, vacant_from, presentable_on, ' +
          'rented_on, expected_rent, released, emp_roster_id, plan_text, plan_owner, plan_next_action',
      )
      .eq('team_id', teamId)
      .is('deleted_at', null);
    if (error) throw error;
    return ((data ?? []) as unknown as Raw[]).map((row) => ({
      id: row['id'],
      ivNo: row['iv_no'],
      property: row['property'],
      landlord: row['landlord'] ?? '',
      source: row['source'],
      noticeFromRenter: toDay(row['notice_from_renter']),
      vacantFrom: toRequiredDay(row['vacant_from']),
      presentableOn: toDay(row['presentable_on']),
      rentedOn: toDay(row['rented_on']),
      expectedRent: row['expected_rent'],
      released: row['released'],
      empRosterId: row['emp_roster_id'],
      planText: row['plan_text'] ?? '',
      planOwner: row['plan_owner'] ?? '',
      planNextAction: toDay(row['plan_next_action']),
    }));
  }

  /** Every log entry of the team's vacancies, newest first. */
  async activities(teamId: string): Promise<Activity[]> {
    const { data, error } = await this.db
      .from('rentals_vacancy_activity')
      .select(
        'id, vacancy_id, kind, occurred_at, summary, portals, renter_name, offer_rent, created_by',
      )
      .eq('team_id', teamId)
      .order('occurred_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: row.id,
      vacancyId: row.vacancy_id,
      kind: row.kind,
      occurredAt: String(row.occurred_at),
      summary: row.summary ?? '',
      portals: row.portals ?? [],
      renterName: row.renter_name,
      offerRent: row.offer_rent,
      createdBy: row.created_by,
    }));
  }

  /** The inventory settings in force for a month, over the defaults (CFG-008). */
  async inventorySettings(teamId: string, month: string): Promise<InventorySettings> {
    const saved = await this.settings.inForce<Partial<InventorySettings>>(
      teamId,
      INVENTORY_SETTING_KEY,
      month,
    );
    return { ...DEFAULT_INVENTORY_SETTINGS, ...(saved ?? {}) };
  }

  /** The roster rows linked to the signed-in person's member rows (the My tab). */
  async myRosterIds(teamId: string, userId: string): Promise<Set<string>> {
    const members = await this.db
      .from('members')
      .select('id')
      .eq('team_id', teamId)
      .eq('user_id', userId);
    if (members.error) throw members.error;
    const memberIds = (members.data ?? []).map((m) => m.id);
    if (!memberIds.length) return new Set();
    const roster = await this.db
      .from('rentals_roster')
      .select('id')
      .eq('team_id', teamId)
      .in('member_id', memberIds);
    if (roster.error) throw roster.error;
    return new Set((roster.data ?? []).map((r) => r.id));
  }

  /** Adds or changes a vacancy; returns an error, or null. */
  async saveVacancy(
    teamId: string,
    id: string | null,
    input: VacancyInput,
  ): Promise<string | null> {
    const columns = {
      iv_no: input.ivNo.trim(),
      property: input.property.trim(),
      landlord: input.landlord.trim() || null,
      source: input.source,
      notice_from_renter: input.source === 'MV' ? input.noticeFromRenter : null,
      vacant_from: input.vacantFrom,
      presentable_on: input.presentableOn,
      rented_on: input.rentedOn,
      expected_rent: input.expectedRent,
      released: input.released,
      emp_roster_id: input.empRosterId,
      plan_text: input.planText.trim() || null,
      plan_owner: input.planOwner.trim() || null,
      plan_next_action: input.planNextAction,
    };
    const { error } = id
      ? await this.db.from('rentals_vacancies').update(columns).eq('id', id)
      : await this.db.from('rentals_vacancies').insert({ team_id: teamId, ...columns });
    return error ? friendlyError(error.message) : null;
  }

  async deleteVacancy(id: string): Promise<string | null> {
    const { error } = await this.db.rpc('soft_delete', {
      p_table: 'rentals_vacancies',
      p_id: id,
    });
    return error ? friendlyError(error.message) : null;
  }

  /** Adds a log entry, or changes one; returns an error, or null. */
  async saveActivity(
    teamId: string,
    id: string | null,
    input: ActivityInput,
  ): Promise<string | null> {
    const columns = {
      occurred_at: input.occurredAt,
      summary: input.summary.trim() || null,
      portals: input.kind === 'posting' ? input.portals : [],
      renter_name: input.renterName?.trim() || null,
      offer_rent: input.kind === 'offer' ? input.offerRent : null,
    };
    const { error } = id
      ? await this.db.from('rentals_vacancy_activity').update(columns).eq('id', id)
      : await this.db.from('rentals_vacancy_activity').insert({
          team_id: teamId,
          vacancy_id: input.vacancyId,
          kind: input.kind,
          ...columns,
        });
    return error ? friendlyError(error.message) : null;
  }

  async deleteActivity(id: string): Promise<string | null> {
    const { error } = await this.db.rpc('rentals_delete_activity', { p_id: id });
    return error ? friendlyError(error.message) : null;
  }
}
