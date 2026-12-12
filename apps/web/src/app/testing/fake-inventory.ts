/** A stand-in for InventoryRepository in UI tests, with builders for vacancies and log entries. */
import { DEFAULT_INVENTORY_SETTINGS } from '@keystone/rules';
import { vi } from 'vitest';
import { Activity, Vacancy } from '../data/inventory.repository';

export function vacancy(over: Partial<Vacancy> = {}): Vacancy {
  return {
    id: 'v1',
    ivNo: 'IV-1001',
    property: 'Flat 7, Baner',
    landlord: 'L. Owner',
    source: 'MV',
    noticeFromRenter: '2026-10-17',
    vacantFrom: '2026-11-15',
    presentableOn: null,
    rentedOn: null,
    expectedRent: 32000,
    released: false,
    empRosterId: 'r2',
    planText: '',
    planOwner: '',
    planNextAction: null,
    ...over,
  };
}

export function activity(over: Partial<Activity> = {}): Activity {
  return {
    id: 'a1',
    vacancyId: 'v1',
    kind: 'call_landlord',
    occurredAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    summary: 'Landlord agrees to repaint',
    portals: [],
    renterName: null,
    offerRent: null,
    createdBy: 'u1',
    ...over,
  };
}

export function fakeInventory(
  vacancies: Vacancy[] = [vacancy()],
  activities: Activity[] = [activity()],
  myRosterIds: string[] = [],
) {
  return {
    vacancies: vi.fn(async () => vacancies),
    activities: vi.fn(async () => activities),
    inventorySettings: vi.fn(async () => DEFAULT_INVENTORY_SETTINGS),
    myRosterIds: vi.fn(async () => new Set(myRosterIds)),
    saveVacancy: vi.fn(async (): Promise<string | null> => null),
    deleteVacancy: vi.fn(async (): Promise<string | null> => null),
    saveActivity: vi.fn(async (): Promise<string | null> => null),
    deleteActivity: vi.fn(async (): Promise<string | null> => null),
  };
}
