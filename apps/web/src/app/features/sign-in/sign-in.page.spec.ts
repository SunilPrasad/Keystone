import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { Session } from '../../core/session';
import { fakeSession, FakeSession, type } from '../../testing/fake-session';
import { SignInPage } from './sign-in.page';

describe('Sign in page (PLT-008)', () => {
  let session: FakeSession;
  let navigate: ReturnType<typeof vi.spyOn>;

  async function render() {
    session = fakeSession('signed-out');
    TestBed.configureTestingModule({
      imports: [SignInPage],
      providers: [provideRouter([]), { provide: Session, useValue: session }],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SignInPage);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const q = <T extends Element>(s: string) => el.querySelector(s) as T;
    return { fixture, el, q };
  }

  it('PLT-008 asks for a username and password, not for the company', async () => {
    const { el } = await render();
    expect(el.querySelector('input[name=username]')).toBeTruthy();
    expect(el.querySelector('input[name=password][type=password]')).toBeTruthy();
    expect(el.textContent).not.toContain('Company');
  });

  it('PLT-008 signs in with what was typed and goes to the page for the new state', async () => {
    const { fixture, q } = await render();
    session.signIn.mockImplementation(async () => {
      session.state.set('set-password');
      return null;
    });
    type(q<HTMLInputElement>('input[name=username]'), 'sunil');
    type(q<HTMLInputElement>('input[name=password]'), 'secret12');
    await fixture.whenStable(); // the screen refreshes after typing, as in a browser
    q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(session.signIn).toHaveBeenCalledWith('sunil', 'secret12');
    expect(navigate).toHaveBeenCalledWith('/set-password');
  });

  it('PLT-008 shows the error, clears the password and stays on the page when sign-in fails', async () => {
    const { fixture, q } = await render();
    session.signIn.mockResolvedValue('Username or password is wrong.');
    type(q<HTMLInputElement>('input[name=username]'), 'sunil');
    type(q<HTMLInputElement>('input[name=password]'), 'wrong999');
    await fixture.whenStable(); // the screen refreshes after typing, as in a browser
    q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(q('[role=alert]')?.textContent).toContain('Username or password is wrong.');
    expect(q<HTMLInputElement>('input[name=password]').value).toBe('');
    expect(navigate).not.toHaveBeenCalled();
  });
});
