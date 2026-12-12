/**
 * Rentals sourcing (spec 15): sums per kind and person over the chosen months, and every rate
 * worked out from those sums, never averaged across rows (RNT-SRC-002). A rate is null when
 * its divisor is 0. Hours carry one decimal.
 */
import { IsoDate } from './calendar';

export type SourcingKind = 'agent' | 'direct' | 'others' | 'client';
export const PROPERTY_KINDS = ['agent', 'direct', 'others'] as const;
export type PropertyKind = (typeof PROPERTY_KINDS)[number];

export interface PropertyCounts {
  meetings: number;
  propSourced: number;
  visitedProps: number;
  clientVisits: number;
  deals: number;
  hours: number;
}

export interface ClientCounts {
  clientsSourced: number;
  clientsVisited: number;
  visitsPortfolio: number;
  visitsDirect: number;
  dealClosed: number;
  hours: number;
}

export interface SourcingEntry {
  rosterId: string;
  month: IsoDate;
  kind: SourcingKind;
  counts: Partial<PropertyCounts & ClientCounts>;
}

export const PROPERTY_FIELDS: (keyof PropertyCounts)[] = [
  'meetings',
  'propSourced',
  'visitedProps',
  'clientVisits',
  'deals',
  'hours',
];
export const CLIENT_FIELDS: (keyof ClientCounts)[] = [
  'clientsSourced',
  'clientsVisited',
  'visitsPortfolio',
  'visitsDirect',
  'dealClosed',
  'hours',
];

/** Rounds to one decimal, so sums of hours do not drift (0.1 + 0.2). */
const oneDecimal = (value: number) => Math.round(value * 10) / 10;
export const sourcingRate = (part: number, whole: number) => (whole > 0 ? part / whole : null);

const zeroProperty = (): PropertyCounts => ({
  meetings: 0,
  propSourced: 0,
  visitedProps: 0,
  clientVisits: 0,
  deals: 0,
  hours: 0,
});
const zeroClient = (): ClientCounts => ({
  clientsSourced: 0,
  clientsVisited: 0,
  visitsPortfolio: 0,
  visitsDirect: 0,
  dealClosed: 0,
  hours: 0,
});

export interface SourcingTotals {
  property: Record<PropertyKind, { byPerson: Map<string, PropertyCounts>; team: PropertyCounts }>;
  client: { byPerson: Map<string, ClientCounts>; team: ClientCounts };
}

function addInto<T extends object>(target: T, counts: Partial<T>, fields: (keyof T)[]): void {
  for (const field of fields) {
    (target[field] as number) = oneDecimal((target[field] as number) + Number(counts[field] ?? 0));
  }
}

/** Sums the entries of the given months, for one person or everyone. */
export function sourcingTotals(
  entries: readonly SourcingEntry[],
  months: readonly IsoDate[],
  rosterId: string | null = null,
): SourcingTotals {
  const property = Object.fromEntries(
    PROPERTY_KINDS.map((kind) => [kind, { byPerson: new Map(), team: zeroProperty() }]),
  ) as SourcingTotals['property'];
  const client: SourcingTotals['client'] = { byPerson: new Map(), team: zeroClient() };
  const wanted = new Set(months);
  for (const entry of entries) {
    if (!wanted.has(entry.month) || (rosterId && entry.rosterId !== rosterId)) continue;
    if (entry.kind === 'client') {
      const row = client.byPerson.get(entry.rosterId) ?? zeroClient();
      addInto(row, entry.counts, CLIENT_FIELDS);
      addInto(client.team, entry.counts, CLIENT_FIELDS);
      client.byPerson.set(entry.rosterId, row);
    } else {
      const table = property[entry.kind];
      const row = table.byPerson.get(entry.rosterId) ?? zeroProperty();
      addInto(row, entry.counts, PROPERTY_FIELDS);
      addInto(table.team, entry.counts, PROPERTY_FIELDS);
      table.byPerson.set(entry.rosterId, row);
    }
  }
  return { property, client };
}

/** The worked-out columns of one properties row: visit rate and client visits per visited property. */
export function propertyRates(counts: PropertyCounts) {
  return {
    visitRate: sourcingRate(counts.visitedProps, counts.propSourced),
    averageVisits: sourcingRate(counts.clientVisits, counts.visitedProps),
  };
}

/** The worked-out columns of one clients row: visit rate and closed rate. */
export function clientRates(counts: ClientCounts) {
  return {
    visitRate: sourcingRate(counts.clientsVisited, counts.clientsSourced),
    closedRate: sourcingRate(counts.dealClosed, counts.clientsSourced),
  };
}

export interface SourcingCards {
  sourced: number;
  sourcedBy: Record<PropertyKind, number>;
  visited: number;
  visitRate: number | null;
  /** Deals on sourced properties only; the clients' "deals closed" is not added. */
  deals: number;
  dealsBy: Record<PropertyKind, number>;
  propertyHours: number;
  clientHours: number;
  hours: number;
  clientsSourced: number;
  clientsVisited: number;
  dealClosed: number;
  hoursPerSourced: number | null;
  hoursPerDeal: number | null;
  dealsPerTenSourced: number | null;
  hoursPerClient: number | null;
}

/** RNT-SRC-002: the cards, from the team sums. */
export function sourcingCards(totals: SourcingTotals): SourcingCards {
  const sum = (field: keyof PropertyCounts) =>
    PROPERTY_KINDS.reduce((total, kind) => total + totals.property[kind].team[field], 0);
  const by = (field: keyof PropertyCounts) =>
    Object.fromEntries(
      PROPERTY_KINDS.map((kind) => [kind, totals.property[kind].team[field]]),
    ) as Record<PropertyKind, number>;
  const sourced = sum('propSourced');
  const visited = sum('visitedProps');
  const deals = sum('deals');
  const propertyHours = oneDecimal(sum('hours'));
  const clientHours = totals.client.team.hours;
  const clientsSourced = totals.client.team.clientsSourced;
  return {
    sourced,
    sourcedBy: by('propSourced'),
    visited,
    visitRate: sourcingRate(visited, sourced),
    deals,
    dealsBy: by('deals'),
    propertyHours,
    clientHours,
    hours: oneDecimal(propertyHours + clientHours),
    clientsSourced,
    clientsVisited: totals.client.team.clientsVisited,
    dealClosed: totals.client.team.dealClosed,
    hoursPerSourced: sourcingRate(propertyHours, sourced),
    hoursPerDeal: sourcingRate(propertyHours, deals),
    dealsPerTenSourced: sourced > 0 ? (10 * deals) / sourced : null,
    hoursPerClient: sourcingRate(clientHours, clientsSourced),
  };
}

/** Hours as typed: 1.5 or 1,5, one decimal at most, up to 9,999.9; blank = 0; else null. */
export function parseHours(typed: string): number | null {
  let text = typed.trim().replace(/\s/g, '');
  if (text === '') return 0;
  if (/^\d*,\d$/.test(text)) text = text.replace(',', '.');
  if (!/^\d*\.?\d$|^\d+$/.test(text)) return null;
  const hours = Number(text);
  return hours <= 9999.9 ? hours : null;
}

/** The `count` months ending with `month` (YYYY-MM-01), oldest first: the span filter. */
export function monthsEnding(month: IsoDate, count: number): IsoDate[] {
  const [year, monthNumber] = month.split('-').map(Number);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, monthNumber - 1 - (count - 1 - index), 1));
    return date.toISOString().slice(0, 10);
  });
}
