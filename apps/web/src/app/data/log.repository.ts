/**
 * The Log tab's records (spec 01): records deleted in the last 30 days and their restore
 * (PLT-014), and the audit log, filtered and a page at a time (PLT-013). Admins only.
 */
import { inject, Injectable } from '@angular/core';
import { Supabase } from '../core/supabase';
import { friendlyError, Raw } from './convert';

export interface DeletedRecord {
  tableName: string;
  id: string;
  label: string;
  deletedAt: string;
  deletedBy: string | null;
}

export interface AuditEntry {
  id: number;
  at: string;
  userId: string | null;
  userLabel: string;
  action: 'insert' | 'update' | 'delete' | 'soft_delete' | 'restore' | 'lock' | 'unlock';
  tableName: string;
  rowLabel: string;
  reason: string | null;
  /** A change: field → [old, new]. An addition or removal: the whole row. */
  changes: Record<string, unknown>;
}

export interface AuditFilter {
  userId: string | null;
  tableName: string | null;
  /** YYYY-MM-DD, both days included. */
  from: string | null;
  to: string | null;
  page: number;
}

/** 100 rows a page (PLT-013). */
export const AUDIT_PAGE_SIZE = 100;

@Injectable({ providedIn: 'root' })
export class LogRepository {
  private readonly db = inject(Supabase).client;

  // ---- Deleted list (PLT-014) ----------------------------------------------------------------

  async deleted(teamId: string): Promise<DeletedRecord[]> {
    const { data, error } = await this.db.rpc('deleted_list', { p_team: teamId });
    if (error) throw error;
    return ((data ?? []) as Raw[])
      .map((row) => ({
        tableName: row['table_name'],
        id: row['id'],
        label: row['label'] ?? '',
        deletedAt: String(row['deleted_at']),
        deletedBy: row['deleted_by'] ?? null,
      }))
      .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
  }

  async restore(tableName: string, id: string): Promise<string | null> {
    const { error } = await this.db.rpc('restore', { p_table: tableName, p_id: id });
    return error ? friendlyError(error.message) : null;
  }

  // ---- Audit log (PLT-013) -------------------------------------------------------------------

  /** One page of the log, newest first, and whether there is a next page. */
  async auditLog(
    teamId: string,
    filter: AuditFilter,
  ): Promise<{ entries: AuditEntry[]; hasMore: boolean }> {
    const start = filter.page * AUDIT_PAGE_SIZE;
    let query = this.db
      .from('audit_log')
      .select('id, at, user_id, user_label, action, table_name, row_label, reason, changes')
      .eq('team_id', teamId)
      .order('at', { ascending: false })
      .range(start, start + AUDIT_PAGE_SIZE); // one extra row tells whether there is more
    if (filter.userId) query = query.eq('user_id', filter.userId);
    if (filter.tableName) query = query.eq('table_name', filter.tableName);
    if (filter.from) query = query.gte('at', filter.from);
    if (filter.to) query = query.lt('at', nextDay(filter.to));
    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []).map((row) => ({
      id: Number(row.id),
      at: String(row.at),
      userId: row.user_id,
      userLabel: row.user_label ?? '',
      action: row.action,
      tableName: row.table_name,
      rowLabel: row.row_label ?? '',
      reason: row.reason,
      changes: (row.changes ?? {}) as Record<string, unknown>,
    }));
    return { entries: rows.slice(0, AUDIT_PAGE_SIZE), hasMore: rows.length > AUDIT_PAGE_SIZE };
  }
}

function nextDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
