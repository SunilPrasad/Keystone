import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { Session } from './core/session';
import { fakeSession, lhsAdmin } from './testing/fake-session';

describe('App shell: top bar (PLT-008)', () => {
  async function render(session = fakeSession()) {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: Session, useValue: session }],
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('PLT-009 shows Keystone and nothing about a person when signed out', async () => {
    const { el } = await render();
    expect(el.querySelector('.brand')?.textContent).toContain('Keystone');
    expect(el.querySelector('.sign-out')).toBeNull();
  });

  it('PLT-009 shows company, team and who is signed in, with Sign out', async () => {
    const { el } = await render(fakeSession('ready', lhsAdmin()));
    expect(el.querySelector('.where')?.textContent).toContain('LHS · Rentals');
    expect(el.querySelector('.who')?.textContent).toContain('Sunil Prasad');
    expect(el.querySelector('.sign-out')).toBeTruthy();
  });

  it('PLT-008 signs out from the top bar and goes to Sign in', async () => {
    const session = fakeSession('ready', lhsAdmin());
    const { fixture, el } = await render(session);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    (el.querySelector('.sign-out') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(session.signOut).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/sign-in');
  });
});
