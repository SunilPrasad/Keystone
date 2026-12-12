/**
 * How the Log shows a change in words (PLT-013): friendly names for areas and fields, money
 * formatted, and one line per changed field ("Net: ₹20,000 → ₹25,000").
 */
import { rupees } from '@keystone/rules';
import { AuditEntry } from '../../data/log.repository';
import { monthLabel } from '../../shared/format';

/** Areas the Log can filter by: database table → words. */
export const AREA_LABEL: Record<string, string> = {
  rentals_deals: 'Deals',
  rentals_team_counts: 'Team counts',
  rentals_coordinator_counts: 'Coordinator counts',
  rentals_closer_counts: 'Closer counts',
  rentals_coordinator_shares: 'Plan split',
  rentals_coordinator_targets: 'Coordinator target x',
  rentals_postings_balance: 'Postings balance',
  rentals_vacancies: 'Inventory',
  rentals_vacancy_activity: 'Inventory log',
  rentals_sourcing: 'Sourcing',
  rentals_roster: 'Roster',
  rentals_roster_pay: 'Fixed pay',
  rentals_months: 'Targets and history',
  rentals_budgets: 'Finance budget',
  settings: 'Settings',
  members: 'Access list',
  month_locks: 'Month lock',
  teams: 'Teams',
  tenants: 'Company',
};

const FIELD_LABEL: Record<string, string> = {
  property: 'Property',
  renter: 'Renter',
  deal_type: 'Type',
  closer_id: 'Closer',
  coordinator_id: 'Coordinator',
  gross: 'Gross',
  share: 'Share',
  net: 'Net',
  deal_date: 'Deal date',
  status: 'Status',
  collected_on: 'Collected on',
  move_in: 'Move-in',
  maintenance_done: 'Maintenance done',
  paperwork_done: 'Paperwork done',
  zoho_ref: 'Zoho ref',
  deleted_at: 'Deleted',
  name: 'Name',
  designation: 'Designation',
  seat: 'Pay seat',
  joined_on: 'Joined on',
  left_on: 'Left on',
  in_pod_pay: 'In Pod Pay',
  can_close: 'Can close',
  member_id: 'Login',
  fixed: 'Fixed pay',
  from_month: 'From',
  target_override: 'Target override',
  history_brokerage: 'Brokerage (history)',
  history_rented: 'Rented (history)',
  amount: 'Amount',
  role: 'Role',
  active: 'Active',
  can_write: 'Can enter data',
  sees_from: 'Sees from',
  value: 'Value',
  opening: 'Opening',
  added: 'Added',
  x: 'Target x',
  iv_no: 'IV number',
  landlord: 'Landlord',
  source: 'Source',
  notice_from_renter: 'Notice from renter',
  vacant_from: 'Vacant from',
  presentable_on: 'Presentable on',
  rented_on: 'Rented on',
  expected_rent: 'Expected rent',
  released: 'Released to outside agents',
  emp_roster_id: 'Emp',
  plan_text: 'Plan',
  plan_owner: 'Plan owner',
  plan_next_action: 'Next action',
  kind: 'Kind',
  occurred_at: 'When',
  summary: 'Summary',
  portals: 'Portals',
  renter_name: "Renter's name",
  offer_rent: 'Offered rent',
  meetings: 'Meetings',
  prop_sourced: 'Properties sourced',
  visited_props: 'Properties visited',
  client_visits: 'Client visits',
  deals: 'Deals',
  clients_sourced: 'Clients sourced',
  clients_visited: 'Clients visited',
  visits_portfolio: 'Visits on portfolio',
  visits_direct: 'Visits direct',
  deal_closed: 'Deals closed',
  hours: 'Hours',
};

/** Fields holding rupees. */
const MONEY_FIELDS = new Set([
  'gross',
  'net',
  'fixed',
  'target_override',
  'history_brokerage',
  'amount',
  'expected_rent',
  'offer_rent',
]);

/** Fields never shown (bookkeeping, or ids with no meaning to a person). */
const HIDDEN_FIELDS = new Set([
  'id',
  'tenant_id',
  'team_id',
  'created_at',
  'created_by',
  'deleted_by',
  'roster_id',
  'vacancy_id',
  'user_id',
]);

/** Links to a person, shown as "changed" (the id means nothing to a reader). */
const LINK_FIELDS = new Set(['emp_roster_id', 'member_id', 'closer_id', 'coordinator_id']);

export function areaLabel(tableName: string): string {
  return AREA_LABEL[tableName] ?? tableName;
}

function valueText(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (MONEY_FIELDS.has(field) && !Number.isNaN(Number(value))) return rupees(Number(value));
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && /^\d{4}-\d{2}-01$/.test(value) && /month/.test(field)) {
    return monthLabel(value);
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/** What happened, in one short phrase. */
export function actionText(entry: AuditEntry): string {
  switch (entry.action) {
    case 'insert':
      return 'Added';
    case 'update':
      return 'Changed';
    case 'delete':
      return 'Removed';
    case 'soft_delete':
      return 'Deleted';
    case 'restore':
      return 'Restored';
    case 'lock':
      return 'Locked';
    case 'unlock':
      return 'Unlocked';
  }
}

/** One line per changed field; nothing for additions and removals (the label says what). */
export function changeLines(entry: AuditEntry): string[] {
  if (entry.action !== 'update' && entry.action !== 'soft_delete' && entry.action !== 'restore') {
    return [];
  }
  return Object.entries(entry.changes)
    .filter(([field]) => !HIDDEN_FIELDS.has(field) && field !== 'deleted_at')
    .map(([field, pair]) => {
      const label = FIELD_LABEL[field] ?? field;
      // A private name is recorded only as "changed", never its values (RNT-OV-008).
      if (!Array.isArray(pair) || LINK_FIELDS.has(field)) return `${label}: changed`;
      return `${label}: ${valueText(field, pair[0])} → ${valueText(field, pair[1])}`;
    });
}
