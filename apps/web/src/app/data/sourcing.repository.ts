/**
 * Rentals sourcing counts (spec 15): the rows of a span of months, the people the viewer may
 * see (and whether they may enter each), and saving a person's month. The database decides who
 * may read and enter what (RNT-SRC-003).
 */
import { inject, Injectable } from '@angular/core';
import {
  CLIENT_FIELDS,
  ClientCounts,
  PROPERTY_FIELDS,
  PropertyCounts,
  SourcingEntry,
  SourcingKind,
} from '@keystone/rules';
import { Supabase } from '../core/supabase';
import { friendlyError, Raw, toRequiredDay } from './convert';

export interface SourcingPerson {
  rosterId: string;
  name: string;
  mayEnter: boolean;
}

/** Database column for each field. */
const COLUMN: Record<keyof PropertyCounts | keyof ClientCounts, string> = {
  meetings: 'meetings',
  propSourced: 'prop_sourced',
  visitedProps: 'visited_props',
  clientVisits: 'client_visits',
  deals: 'deals',
  clientsSourced: 'clients_sourced',
  clientsVisited: 'clients_visited',
  visitsPortfolio: 'visits_portfolio',
  visitsDirect: 'visits_direct',
  dealClosed: 'deal_closed',
  hours: 'hours',
};

const fieldsOf = (kind: SourcingKind) => (kind === 'client' ? CLIENT_FIELDS : PROPERTY_FIELDS);

@Injectable({ providedIn: 'root' })
export class SourcingRepository {
  private readonly db = inject(Supabase).client;

  async entries(teamId: string, months: readonly string[]): Promise<SourcingEntry[]> {
    const { data, error } = await this.db
      .from('rentals_sourcing')
      .select(`roster_id, month, kind, ${Object.values(COLUMN).join(', ')}`)
      .eq('team_id', teamId)
      .in('month', months as string[]);
    if (error) throw error;
    return ((data ?? []) as unknown as Raw[]).map((row) => {
      const kind = row['kind'] as SourcingKind;
      const counts = Object.fromEntries(
        fieldsOf(kind).map((field) => [field, Number(row[COLUMN[field]] ?? 0)]),
      );
      return { rosterId: row['roster_id'], month: toRequiredDay(row['month']), kind, counts };
    });
  }

  async people(teamId: string, month: string): Promise<SourcingPerson[]> {
    const { data, error } = await this.db.rpc('rentals_sourcing_people', {
      p_team: teamId,
      p_month: month,
    });
    if (error) throw error;
    return ((data ?? []) as Raw[]).map((row) => ({
      rosterId: row['roster_id'],
      name: row['name'],
      mayEnter: !!row['may_enter'],
    }));
  }

  /** Saves a person's month, every kind at once; returns an error, or null. */
  async saveMonth(
    teamId: string,
    rosterId: string,
    month: string,
    byKind: Record<SourcingKind, Partial<PropertyCounts & ClientCounts>>,
  ): Promise<string | null> {
    const rows = (Object.keys(byKind) as SourcingKind[]).map((kind) => ({
      team_id: teamId,
      roster_id: rosterId,
      month,
      kind,
      ...Object.fromEntries(
        fieldsOf(kind).map((field) => [COLUMN[field], byKind[kind][field] ?? 0]),
      ),
    }));
    const { error } = await this.db
      .from('rentals_sourcing')
      .upsert(rows, { onConflict: 'team_id,roster_id,month,kind' });
    return error ? friendlyError(error.message) : null;
  }
}
