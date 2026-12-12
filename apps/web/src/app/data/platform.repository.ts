/**
 * Platform records every module shares (spec 01): month locks (PLT-015), the team's access
 * list and the login log (PLT-003 to PLT-006, PLT-011).
 * The database decides who may read or change each.
 */
import { inject, Injectable } from '@angular/core';
import { Supabase } from '../core/supabase';
import { friendlyError, toDay, toRequiredDay } from './convert';
import { Role } from './my-access.repository';

/** One line of the login log (PLT-011): when, by whom, what, for whom. */
export interface LoginLogEntry {
  id: number;
  at: string;
  byUser: string | null;
  action: 'create' | 'reset' | 'deactivate' | 'reactivate' | 'grant_admin' | 'remove_admin';
  targetLabel: string;
}

/** One row of the access list: a person's role in the team. */
export interface Member {
  id: string;
  userId: string | null;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  canWrite: boolean;
  seesFrom: string | null;
}

export type MemberInput = Omit<Member, 'id' | 'userId'>;

@Injectable({ providedIn: 'root' })
export class PlatformRepository {
  private readonly db = inject(Supabase).client;

  // ---- Month lock (PLT-015) ------------------------------------------------------------------

  /** The team's locked months, YYYY-MM-01. */
  async lockedMonths(teamId: string): Promise<Set<string>> {
    const { data, error } = await this.db.from('month_locks').select('month').eq('team_id', teamId);
    if (error) throw error;
    return new Set((data ?? []).map((row) => toRequiredDay(row.month)));
  }

  async lockMonth(teamId: string, month: string): Promise<string | null> {
    const { error } = await this.db.rpc('lock_month', { p_team: teamId, p_month: month });
    return error ? friendlyError(error.message) : null;
  }

  async unlockMonth(teamId: string, month: string, reason: string): Promise<string | null> {
    const { error } = await this.db.rpc('unlock_month', {
      p_team: teamId,
      p_month: month,
      p_reason: reason,
    });
    return error ? friendlyError(error.message) : null;
  }

  // ---- Access list (PLT-003 to PLT-006) ------------------------------------------------------

  async members(teamId: string): Promise<Member[]> {
    const { data, error } = await this.db
      .from('members')
      .select('id, user_id, email, name, role, active, can_write, sees_from')
      .eq('team_id', teamId)
      .order('name');
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: row.id,
      userId: row.user_id,
      email: row.email ?? '',
      name: row.name,
      role: row.role,
      active: row.active,
      canWrite: row.can_write,
      seesFrom: toDay(row.sees_from),
    }));
  }

  /** Adds a person to the team by email, or changes their row; returns an error, or null. */
  async saveMember(teamId: string, id: string | null, member: MemberInput): Promise<string | null> {
    const columns = {
      name: member.name.trim(),
      role: member.role,
      active: member.active,
      can_write: member.canWrite,
      sees_from: member.seesFrom,
    };
    const { error } = id
      ? await this.db.from('members').update(columns).eq('id', id)
      : await this.db
          .from('members')
          .insert({ team_id: teamId, email: member.email.trim().toLowerCase(), ...columns });
    return error ? memberError(error.message) : null;
  }

  async loginLog(teamId: string): Promise<LoginLogEntry[]> {
    const { data, error } = await this.db
      .from('login_log')
      .select('id, at, by_user, action, target_label')
      .eq('team_id', teamId)
      .order('at', { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: Number(row.id),
      at: String(row.at),
      byUser: row.by_user,
      action: row.action,
      targetLabel: row.target_label ?? '',
    }));
  }
}

function memberError(message: string): string {
  if (/duplicate key/.test(message)) return 'This person already has that role in the team.';
  if (/last active admin|at least one/i.test(message)) return message;
  return friendlyError(message);
}
