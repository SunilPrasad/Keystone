import { inject, Injectable } from '@angular/core';
import { Supabase } from '../core/supabase';

export type Role = 'admin' | 'manager' | 'coordinator' | 'executive';

export interface MyLogin {
  username: string | null;
  authMethod: 'google' | 'password';
  mustChangePassword: boolean;
  active: boolean;
}

export interface MyCompany {
  id: string;
  code: string;
  name: string;
  roleNames: Partial<Record<Role, string>>;
  /** First month of the financial year, 1–12 (CFG-002). */
  fyStartMonth: number;
}

export interface MyMembership {
  teamId: string;
  teamName: string;
  name: string;
  role: Role;
  canWrite: boolean;
  /** First month this person may see (PLT-006), YYYY-MM-DD or null. */
  seesFrom: string | null;
}

/** The signed-in person's own login, company and team memberships. Row-level security limits
 *  every read to what this person may see. */
@Injectable({ providedIn: 'root' })
export class MyAccessRepository {
  private readonly db = inject(Supabase).client;

  async login(userId: string): Promise<MyLogin | null> {
    const { data, error } = await this.db
      .from('logins')
      .select('username, auth_method, must_change_password, active')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return data
      ? {
          username: data.username,
          authMethod: data.auth_method,
          mustChangePassword: data.must_change_password,
          active: data.active,
        }
      : null;
  }

  /** The company named in the token; nothing if the token carries none. */
  async company(): Promise<MyCompany | null> {
    const { data, error } = await this.db
      .from('tenants')
      .select('id, code, name, role_names, fy_start_month')
      .maybeSingle();
    if (error) throw error;
    return data
      ? {
          id: data.id,
          code: data.code,
          name: data.name,
          roleNames: data.role_names ?? {},
          fyStartMonth: data.fy_start_month ?? 4,
        }
      : null;
  }

  async memberships(userId: string): Promise<MyMembership[]> {
    const [members, teams] = await Promise.all([
      this.db
        .from('members')
        .select('team_id, name, role, can_write, sees_from')
        .eq('user_id', userId)
        .eq('active', true),
      this.db.from('teams').select('id, name'),
    ]);
    if (members.error) throw members.error;
    if (teams.error) throw teams.error;
    const teamName = new Map((teams.data ?? []).map((t) => [t.id as string, t.name as string]));
    return (members.data ?? []).map((m) => ({
      teamId: m.team_id,
      teamName: teamName.get(m.team_id) ?? '—',
      name: m.name,
      role: m.role,
      canWrite: m.can_write,
      seesFrom: m.sees_from ?? null,
    }));
  }
}
