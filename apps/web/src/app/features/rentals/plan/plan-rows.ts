/**
 * The rows the Plan cards show, put together from the loaded records. Figures come from the
 * database (targets) and @keystone/rules (who is on the roster); nothing is worked out here.
 */
import { isOnRosterInMonth } from '@keystone/rules';
import { PlanMonth } from '../../../data/plan.repository';
import { Member } from '../../../data/platform.repository';
import { MonthSummary, RosterRow } from '../../../data/rentals.repository';
import { PlanMonthRow } from './months-card/months-card.component';
import { RosterCardRow } from './roster-card/roster-card.component';

export function planMonthRows(
  summaries: readonly MonthSummary[],
  planMonths: readonly PlanMonth[],
  budgetByMonth: ReadonlyMap<string, number> | null,
  lockedMonths: ReadonlySet<string>,
  dealLoggingStart: string | null,
): PlanMonthRow[] {
  const byMonth = new Map(planMonths.map((m) => [m.month, m]));
  return summaries.map((summary) => {
    const typed = byMonth.get(summary.month);
    return {
      month: summary.month,
      podTarget: summary.levels?.target ?? null,
      override: typed?.targetOverride ?? null,
      targetUsed: summary.target,
      budget: budgetByMonth ? (budgetByMonth.get(summary.month) ?? null) : null,
      isBeforeLogging: !!dealLoggingStart && summary.month < dealLoggingStart,
      historyBrokerage: typed?.historyBrokerage ?? null,
      historyRented: typed?.historyRented ?? null,
      isLocked: lockedMonths.has(summary.month),
    };
  });
}

export function rosterCardRows(
  roster: readonly RosterRow[],
  members: readonly Member[],
  chosenMonth: string,
): RosterCardRow[] {
  const memberNames = new Map(members.map((m) => [m.id, m.name]));
  return roster.map((row) => {
    const pay = row.pay.find((p) => p.fromMonth <= chosenMonth);
    return {
      row,
      isOnTeam: isOnRosterInMonth(row, chosenMonth),
      fixed: pay ? { amount: pay.fixed, fromMonth: pay.fromMonth } : null,
      memberName: row.memberId ? (memberNames.get(row.memberId) ?? 'linked') : '',
    };
  });
}
