import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { fakeSession } from '../testing/fake-session';
import { Session, SessionState } from './session';
import { onlyWhen } from './session.guard';

describe('page guard: each page only in its own state', () => {
  async function check(pageFor: SessionState, personIs: SessionState) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Session, useValue: fakeSession(personIs) }],
    });
    const result = await TestBed.runInInjectionContext(() =>
      onlyWhen(pageFor)({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    TestBed.resetTestingModule();
    return result instanceof UrlTree ? result.toString() : result;
  }

  it('PLT-009 lets a person on to the page for their state', async () => {
    expect(await check('ready', 'ready')).toBe(true);
    expect(await check('signed-out', 'signed-out')).toBe(true);
  });

  it('PLT-009 sends a signed-out person to Sign in', async () => {
    expect(await check('ready', 'signed-out')).toBe('/sign-in');
  });

  it('PLT-004 keeps a new or reset login on Set your password until it is saved', async () => {
    expect(await check('ready', 'set-password')).toBe('/set-password');
    expect(await check('no-access', 'set-password')).toBe('/set-password');
  });

  it('PLT-009 sends someone without a company to No access', async () => {
    expect(await check('ready', 'no-access')).toBe('/no-access');
  });

  it('PLT-009 sends a signed-in person away from Sign in to their page', async () => {
    expect(await check('signed-out', 'ready')).toBe('/');
  });
});
