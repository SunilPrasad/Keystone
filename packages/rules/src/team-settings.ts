/**
 * A Rentals team's own settings (CFG-003, CFG-004) and the defaults that apply until an admin
 * saves something. LHS's values are the defaults; nothing else in code assumes them.
 */
import { IsoDate, Weekday } from './calendar';

export interface TeamSettings {
  /** Days of the week with no work, 0 = Sunday (pace, RNT-TGT-006). */
  weeklyOff: Weekday[];
  /** Deals are logged one by one from this month; earlier months use typed history. */
  dealLoggingStart: IsoDate | null;
  /** Used to turn rupees still needed into deals (RNT-TGT-007). */
  planningNetPerDeal: number;
  /** Team Salary ceiling as a share of brokerage, in percent (RNT-TGT-008). */
  envelopePercent: number;
  managerSeesAllDeals: boolean;
  managerSeesSalaryTotals: boolean;
  managerSeesIndividualPay: boolean;
}

export const DEFAULT_TEAM_SETTINGS: TeamSettings = {
  weeklyOff: [2],
  dealLoggingStart: null,
  planningNetPerDeal: 20000,
  envelopePercent: 40,
  managerSeesAllDeals: true,
  managerSeesSalaryTotals: true,
  managerSeesIndividualPay: false,
};

/** The setting key each field is saved under (PLT-012). */
export const TEAM_SETTING_KEYS: Record<keyof TeamSettings, string> = {
  weeklyOff: 'rentals.weekly_off',
  dealLoggingStart: 'rentals.deal_logging_start',
  planningNetPerDeal: 'rentals.planning_net_per_deal',
  envelopePercent: 'rentals.envelope',
  managerSeesAllDeals: 'rentals.manager_sees_all_deals',
  managerSeesSalaryTotals: 'rentals.manager_sees_salary_totals',
  managerSeesIndividualPay: 'rentals.manager_sees_individual_pay',
};

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/** Which settings differ between two versions, so only those are saved. */
export function changedTeamSettings(
  before: TeamSettings,
  after: TeamSettings,
): (keyof TeamSettings)[] {
  return (Object.keys(after) as (keyof TeamSettings)[]).filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  );
}

/** Fixed pay offered when adding a person to the roster, by pay seat (CFG-010). */
export const DEFAULT_QUICK_ADD_FIXED: Record<
  'manager' | 'executive' | 'coordinator' | 'none',
  number
> = { manager: 0, executive: 25000, coordinator: 27000, none: 0 };
