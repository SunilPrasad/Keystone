import { depthOf } from '@keystone/rules';
import { FunnelMonth } from '../../../data/funnel.repository';

/** One month's team figures for the compare and history tables. */
export interface FunnelRow {
  month: string;
  postings: number | null;
  leads: number | null;
  prospects: number | null;
  scheduled: number | null;
  visited: number | null;
  snt: number | null;
  offers: number | null;
  rented: number | null;
  depth: number | null;
  verified: boolean;
  hasData: boolean;
}

const sum = (xs: (number | null)[]) =>
  xs.some((x) => x != null) ? xs.reduce<number>((t, x) => t + (x ?? 0), 0) : null;

export function funnelRow(f: FunnelMonth): FunnelRow {
  const visited = sum(f.coordinators.map((c) => c.visited));
  const snt = sum(f.coordinators.map((c) => c.snt));
  const offers = sum(f.coordinators.map((c) => c.offers));
  const t = f.team;
  return {
    month: f.month,
    postings: t.postings,
    leads: t.leads,
    prospects: t.prospects,
    scheduled: t.scheduled,
    visited,
    snt,
    offers,
    rented: f.rentedOwn,
    depth: depthOf(snt, visited),
    verified: t.verified,
    hasData: t.entered || visited != null || f.rentedOwn > 0,
  };
}

export const ROW_STAGES: { key: keyof FunnelRow; label: string }[] = [
  { key: 'postings', label: 'Postings' },
  { key: 'leads', label: 'Leads' },
  { key: 'prospects', label: 'Prospects' },
  { key: 'scheduled', label: 'Visits scheduled' },
  { key: 'visited', label: 'Visited renters' },
  { key: 'snt', label: 'S&T showings' },
  { key: 'offers', label: 'Offers' },
  { key: 'rented', label: 'Rented (own)' },
];
