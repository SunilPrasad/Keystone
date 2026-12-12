import { inject, Injectable, signal } from '@angular/core';
import { MyAccessRepository, MyCompany, MyLogin, MyMembership } from '../data/my-access.repository';
import {
  normaliseUsername,
  passwordProblem,
  signInAddress,
  tokenClaims,
  USERNAME_PATTERN,
} from './sign-in-rules';
import { Supabase } from './supabase';
import { TWO_STEP_REQUIRED } from './two-step';

/**
 * Where the signed-in person stands:
 * - loading: not known yet
 * - signed-out: show Sign in
 * - set-password: a new or reset login; only "Set your password" is shown (PLT-008)
 * - no-access: signed in, but no active login or no company in the token
 * - two-step: an admin who has not done the second sign-in step in this session (D-024)
 * - ready: signed in with a company
 */
export type SessionState =
  'loading' | 'signed-out' | 'set-password' | 'no-access' | 'two-step' | 'ready';

export interface Me {
  userId: string;
  login: MyLogin | null;
  company: MyCompany | null;
  memberships: MyMembership[];
  /** The second sign-in step was done in this session (aal2). Admin rights need it (D-024). */
  twoStepDone: boolean;
  /** Why the person has no access, when state is no-access. */
  noAccessReason?: string;
}

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly auth = inject(Supabase).client.auth;
  private readonly access = inject(MyAccessRepository);

  readonly state = signal<SessionState>('loading');
  readonly me = signal<Me | null>(null);

  private loading: Promise<void> | null = null;

  /** Resolves once the state is known. */
  ready(): Promise<void> {
    return (this.loading ??= this.load());
  }

  /** Returns an error to show, or null when signed in. */
  async signIn(typedUsername: string, password: string): Promise<string | null> {
    const username = normaliseUsername(typedUsername);
    if (!USERNAME_PATTERN.test(username) || !password) return 'Username or password is wrong.';
    const { error } = await this.auth.signInWithPassword({
      email: signInAddress(username),
      password,
    });
    if (error) {
      return error.status === 429
        ? 'Too many attempts. Wait a minute and try again.'
        : 'Username or password is wrong.';
    }
    await this.reload();
    return null;
  }

  /** Returns an error to show, or null when the password is saved. */
  async setPassword(password: string, repeated: string): Promise<string | null> {
    const problem = passwordProblem(password);
    if (problem) return problem;
    if (password !== repeated) return 'The two passwords are different.';
    const { error } = await this.auth.updateUser({ password });
    if (error) return error.message;
    // The database has now cleared "must change password"; a fresh token carries the company.
    await this.auth.refreshSession();
    await this.reload();
    return null;
  }

  /** After the second step: a fresh token says so, then everything is read again. */
  async twoStepPassed(): Promise<void> {
    await this.auth.refreshSession();
    await this.reload();
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
    this.me.set(null);
    this.state.set('signed-out');
  }

  private reload(): Promise<void> {
    this.loading = this.load();
    return this.loading;
  }

  private async load(): Promise<void> {
    const { data } = await this.auth.getSession();
    const session = data.session;
    if (!session) {
      this.me.set(null);
      this.state.set('signed-out');
      return;
    }
    const userId = session.user.id;
    const claims = tokenClaims(session.access_token);
    const me: Me = {
      userId,
      login: null,
      company: null,
      memberships: [],
      twoStepDone: !TWO_STEP_REQUIRED || claims['aal'] === 'aal2',
    };
    try {
      me.login = await this.access.login(userId);
      if (!me.login || !me.login.active) {
        me.noAccessReason = 'This login is not active. Ask an admin of your team.';
        return this.settle(me, 'no-access');
      }
      if (me.login.mustChangePassword) return this.settle(me, 'set-password');
      if (!claims['tenant_id']) {
        me.noAccessReason = 'Your login is not linked to a company yet. Ask an admin of your team.';
        return this.settle(me, 'no-access');
      }
      [me.company, me.memberships] = await Promise.all([
        this.access.company(),
        this.access.memberships(userId),
      ]);
      if (!me.company) {
        me.noAccessReason = 'Your company could not be read. Sign out and in again.';
        return this.settle(me, 'no-access');
      }
      if (!me.twoStepDone && me.memberships.some((m) => m.role === 'admin')) {
        return this.settle(me, 'two-step');
      }
      this.settle(me, 'ready');
    } catch (e) {
      me.noAccessReason = `Could not load your access: ${e instanceof Error ? e.message : String(e)}`;
      this.settle(me, 'no-access');
    }
  }

  private settle(me: Me, state: SessionState): void {
    this.me.set(me);
    this.state.set(state);
  }
}

/** The page each state belongs on. */
export function pathFor(state: SessionState): string {
  switch (state) {
    case 'signed-out':
      return '/sign-in';
    case 'set-password':
      return '/set-password';
    case 'no-access':
      return '/no-access';
    case 'two-step':
      return '/two-step';
    default:
      return '/';
  }
}
