/**
 * The Payroll tab's records (spec 16, R-4.1.12): each roster seat's fixed pay for its days in a
 * month, and the team's fixed total, as far as the viewer may see them (the database decides).
 */
import { inject, Injectable } from '@angular/core';
import { Supabase } from '../core/supabase';
import { Raw, toRequiredDay } from './convert';
import { Seat } from './rentals.repository';

export interface PayrollSeat {
  rosterId: string;
  name: string;
  designation: string;
  seat: Seat;
  inPodPay: boolean;
  /** Fixed pay for the days on the roster; null when the viewer may not see it. */
  fixed: number | null;
}

export interface PayrollMonth {
  month: string;
  people: PayrollSeat[];
  /** Null when the viewer may not see the team's salary totals. */
  fixedTotal: number | null;
}

@Injectable({ providedIn: 'root' })
export class PayrollRepository {
  private readonly db = inject(Supabase).client;

  /** Null for those who may not see Payroll. */
  async month(teamId: string, month: string): Promise<PayrollMonth | null> {
    const { data, error } = await this.db.rpc('rentals_payroll_month', {
      p_team: teamId,
      p_month: month,
    });
    if (error) throw error;
    if (!data) return null;
    const raw = data as Raw;
    return {
      month: toRequiredDay(raw['month']),
      fixedTotal: raw['fixed_total'] ?? null,
      people: ((raw['people'] ?? []) as Raw[]).map((p) => ({
        rosterId: p['roster_id'],
        name: p['name'],
        designation: p['designation'] ?? '',
        seat: p['seat'],
        inPodPay: !!p['in_pod_pay'],
        fixed: p['fixed'] ?? null,
      })),
    };
  }
}
