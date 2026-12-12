/**
 * Settings by month (PLT-012, CFG-001): each version is "from month M, value V". Reading gives
 * the value in force for a month; saving writes the version for a month, refusing it when
 * someone else saved the same version in between. Only admins save (the database checks).
 */
import { inject, Injectable } from '@angular/core';
import { Supabase } from '../core/supabase';
import { friendlyError, toRequiredDay } from './convert';

export interface SettingVersion<T> {
  fromMonth: string;
  value: T;
  version: number;
}

@Injectable({ providedIn: 'root' })
export class SettingsRepository {
  private readonly db = inject(Supabase).client;

  /** The value in force for the month, or null when none was ever saved (defaults apply). */
  async inForce<T>(teamId: string, key: string, month: string): Promise<T | null> {
    const { data, error } = await this.db.rpc('setting_in_force', {
      p_team: teamId,
      p_key: key,
      p_month: month,
    });
    if (error) throw error;
    return (data ?? null) as T | null;
  }

  /** Every saved version of a setting, newest first. */
  async versions<T>(teamId: string, key: string): Promise<SettingVersion<T>[]> {
    const { data, error } = await this.db
      .from('settings')
      .select('from_month, value, version')
      .eq('team_id', teamId)
      .eq('key', key)
      .order('from_month', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => ({
      fromMonth: toRequiredDay(row.from_month),
      value: row.value as T,
      version: Number(row.version),
    }));
  }

  /** Saves the value from a month on; returns an error to show, or null. */
  async save<T>(teamId: string, key: string, fromMonth: string, value: T): Promise<string | null> {
    const { data: existing } = await this.db
      .from('settings')
      .select('version')
      .eq('team_id', teamId)
      .eq('key', key)
      .eq('from_month', fromMonth)
      .maybeSingle();
    const { error } = await this.db.rpc('save_setting', {
      p_team: teamId,
      p_key: key,
      p_from_month: fromMonth,
      p_value: value,
      p_expected_version: existing?.version ?? null,
    });
    return error ? friendlyError(error.message) : null;
  }
}
