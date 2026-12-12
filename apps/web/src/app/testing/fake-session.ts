import { signal } from '@angular/core';
import { vi } from 'vitest';
import { Me, Session, SessionState } from '../core/session';

/** A stand-in for Session in UI tests: no Supabase, every method is a spy. */
export function fakeSession(state: SessionState = 'signed-out', me: Me | null = null) {
  return {
    state: signal<SessionState>(state),
    me: signal<Me | null>(me),
    ready: vi.fn(async () => undefined),
    signIn: vi.fn(async (_u: string, _p: string): Promise<string | null> => null),
    setPassword: vi.fn(async (_p: string, _r: string): Promise<string | null> => null),
    signOut: vi.fn(async () => undefined),
  };
}
export type FakeSession = ReturnType<typeof fakeSession>;
export const asSession = (fake: FakeSession) => fake as unknown as Session;

/** An admin of LHS · Rentals, as the "me" page sees them. */
export function lhsAdmin(overrides: Partial<Me> = {}): Me {
  return {
    userId: 'u1',
    login: { username: 'sunil', authMethod: 'password', mustChangePassword: false, active: true },
    company: {
      id: 't1',
      code: 'lhs',
      name: 'LHS',
      roleNames: { admin: 'Admin', executive: 'Sales Executive' },
      fyStartMonth: 4,
    },
    memberships: [
      {
        teamId: 'team1',
        teamName: 'Rentals',
        name: 'Sunil Prasad',
        role: 'admin',
        canWrite: true,
        seesFrom: null,
      },
    ],
    twoStepDone: false,
    ...overrides,
  };
}

/** Types into an input the way a person does. */
export function type(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}
