import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { pathFor, Session, SessionState } from './session';

/** A page is shown only in its own state; otherwise the person is sent to the page for their state. */
export function onlyWhen(state: SessionState): CanActivateFn {
  return async () => {
    const session = inject(Session);
    const router = inject(Router);
    await session.ready();
    const now = session.state();
    return now === state ? true : router.parseUrl(pathFor(now));
  };
}
