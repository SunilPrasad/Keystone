import { vi } from 'vitest';
import {
  Deal,
  DealType,
  MonthSummary,
  RentalsRepository,
  RosterRow,
} from '../data/rentals.repository';

export const TYPES: DealType[] = [
  { name: 'Direct-Portfolio', share: 1, noBrokerage: false },
  { name: 'Intake', share: 0.5, noBrokerage: false },
  { name: 'Service', share: 0, noBrokerage: true },
];

export const ROSTER: RosterRow[] = [
  {
    id: 'r1',
    name: 'Asha Kulkarni',
    designation: 'ASM',
    seat: 'manager',
    joinedOn: '2026-04-01',
    leftOn: null,
    inPodPay: true,
    canClose: false,
    memberId: null,
    pay: [{ fromMonth: '2026-04-01', fixed: 35000 }],
  },
  {
    id: 'r2',
    name: 'Ravi Deshmukh',
    designation: 'Sales Executive',
    seat: 'executive',
    joinedOn: '2026-04-01',
    leftOn: null,
    inPodPay: true,
    canClose: false,
    memberId: null,
    pay: [{ fromMonth: '2026-04-01', fixed: 25000 }],
  },
  {
    id: 'r3',
    name: 'Sameer Shaikh',
    designation: 'Sales Executive',
    seat: 'executive',
    joinedOn: '2026-04-01',
    leftOn: '2026-08-31',
    inPodPay: true,
    canClose: false,
    memberId: null,
    pay: [],
  },
];

export function deal(over: Partial<Deal> = {}): Deal {
  return {
    id: 'd1',
    property: '2BHK Wakad – Flat 101',
    renter: 'A. Sharma',
    dealType: 'Direct-Portfolio',
    closerId: 'r2',
    coordinatorId: null,
    gross: 30000,
    share: 1,
    net: 30000,
    dealDate: '2026-12-02',
    status: 'open',
    collectedOn: null,
    moveIn: '2026-12-20',
    maintenanceDone: '2026-12-02',
    paperworkDone: '2026-12-02',
    zohoRef: null,
    ...over,
  };
}

export function summary(over: Partial<MonthSummary> = {}): MonthSummary {
  return {
    month: '2026-12-01',
    today: '2026-12-10',
    loggingStarted: true,
    brokerage: 210000,
    rented: 8,
    target: 420000,
    targetSource: 'pod',
    targetMultiple: 7,
    zone: 'poor',
    targetReached: false,
    weeklyOff: [2],
    planningNetPerDeal: 20000,
    podPay: 60000,
    levels: { threshold: 300000, target: 420000, excellent: 600000 },
    ...over,
  };
}

/** A stand-in for RentalsRepository in UI tests. */
export function fakeRentals(deals: Deal[] = [deal()], carried: Deal[] = []) {
  return {
    monthSummary: vi.fn(async (_t: string, month: string) => summary({ month })),
    roster: vi.fn(async () => ROSTER),
    budgets: vi.fn(async () => new Map<string, number>()),
    deals: vi.fn(async () => ({ month: deals, carried })),
    dealTypes: vi.fn(async () => TYPES),
    readyDays: vi.fn(async () => 3),
    saveDeal: vi.fn(async (): Promise<string | null> => null),
    deleteDeal: vi.fn(async (): Promise<string | null> => null),
  };
}
export const asRentals = (f: ReturnType<typeof fakeRentals>) => f as unknown as RentalsRepository;
