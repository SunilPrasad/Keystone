/** A stand-in for SourcingRepository in UI tests. */
import { SourcingEntry } from '@keystone/rules';
import { vi } from 'vitest';
import { SourcingPerson } from '../data/sourcing.repository';

export function sourcingEntry(over: Partial<SourcingEntry> = {}): SourcingEntry {
  return {
    rosterId: 'r2',
    month: '2026-12-01',
    kind: 'agent',
    counts: {
      meetings: 3,
      propSourced: 10,
      visitedProps: 4,
      clientVisits: 6,
      deals: 1,
      hours: 2.5,
    },
    ...over,
  };
}

export function fakeSourcing(
  entries: SourcingEntry[] = [sourcingEntry()],
  people: SourcingPerson[] = [{ rosterId: 'r2', name: 'Ravi Deshmukh', mayEnter: true }],
) {
  return {
    entries: vi.fn(async () => entries),
    people: vi.fn(async () => people),
    saveMonth: vi.fn(async (): Promise<string | null> => null),
  };
}
