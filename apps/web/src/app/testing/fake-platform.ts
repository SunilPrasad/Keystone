/** Stand-ins for PlanRepository, PlatformRepository and LogRepository in UI tests. */
import { DEFAULT_TEAM_SETTINGS, TeamSettings } from '@keystone/rules';
import { vi } from 'vitest';
import { PlanMonth } from '../data/plan.repository';
import { AuditEntry, DeletedRecord } from '../data/log.repository';
import { LoginLogEntry, Member } from '../data/platform.repository';

export function member(over: Partial<Member> = {}): Member {
  return {
    id: 'm1',
    userId: 'u1',
    email: 'sunil@users.keystone.internal',
    name: 'Sunil Prasad',
    role: 'admin',
    active: true,
    canWrite: true,
    seesFrom: null,
    ...over,
  };
}

export function auditEntry(over: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: 1,
    at: '2026-12-10T09:30:00+00:00',
    userId: 'u1',
    userLabel: 'sunil@users.keystone.internal',
    action: 'update',
    tableName: 'rentals_deals',
    rowLabel: '2BHK Wakad – Flat 101',
    reason: null,
    changes: { net: [20000, 25000] },
    ...over,
  };
}

export function fakePlatform(
  options: {
    locked?: string[];
    members?: Member[];
    loginLog?: LoginLogEntry[];
  } = {},
) {
  return {
    lockedMonths: vi.fn(async () => new Set(options.locked ?? [])),
    lockMonth: vi.fn(async (): Promise<string | null> => null),
    unlockMonth: vi.fn(async (): Promise<string | null> => null),
    members: vi.fn(async () => options.members ?? [member()]),
    saveMember: vi.fn(async (): Promise<string | null> => null),
    loginLog: vi.fn(async () => options.loginLog ?? []),
  };
}

export function fakePlan(options: { months?: PlanMonth[]; settings?: Partial<TeamSettings> } = {}) {
  return {
    months: vi.fn(async () => options.months ?? []),
    teamSettings: vi.fn(async () => ({ ...DEFAULT_TEAM_SETTINGS, ...options.settings })),
    saveTeamSettings: vi.fn(async (): Promise<string | null> => null),
    saveRosterRow: vi.fn(async (): Promise<string | null> => null),
    savePay: vi.fn(async (): Promise<string | null> => null),
    saveMonth: vi.fn(async (): Promise<string | null> => null),
    saveBudget: vi.fn(async (): Promise<string | null> => null),
  };
}

export function fakeLog(options: { deleted?: DeletedRecord[]; entries?: AuditEntry[] } = {}) {
  return {
    deleted: vi.fn(async () => options.deleted ?? []),
    restore: vi.fn(async (): Promise<string | null> => null),
    auditLog: vi.fn(async () => ({ entries: options.entries ?? [auditEntry()], hasMore: false })),
  };
}
