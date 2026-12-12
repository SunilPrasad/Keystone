import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { Session } from '../../core/session';
import { fakeSession, FakeSession, type } from '../../testing/fake-session';
import { SetPasswordPage } from './set-password.page';

describe('Set your password page (PLT-008)', () => {
  let session: FakeSession;
  let navigate: ReturnType<typeof vi.spyOn>;

  async function render() {
    session = fakeSession('set-password');
    TestBed.configureTestingModule({
      imports: [SetPasswordPage],
      providers: [provideRouter([]), { provide: Session, useValue: session }],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SetPasswordPage);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const q = <T extends Element>(s: string) => el.querySelector(s) as T;
    return { fixture, el, q };
  }

  it('PLT-004 states the password rule', async () => {
    const { el } = await render();
    expect(el.textContent).toContain('8 to 72 characters, with at least one digit');
  });

  it('PLT-004 saves both typed passwords and goes on when they are accepted', async () => {
    const { fixture, q } = await render();
    session.setPassword.mockImplementation(async () => {
      session.state.set('ready');
      return null;
    });
    type(q<HTMLInputElement>('input[name=new-password]'), 'goodpass1');
    type(q<HTMLInputElement>('input[name=repeat-password]'), 'goodpass1');
    await fixture.whenStable(); // the screen refreshes after typing, as in a browser
    q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(session.setPassword).toHaveBeenCalledWith('goodpass1', 'goodpass1');
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('PLT-004 shows why a password is refused and stays on the page', async () => {
    const { fixture, q } = await render();
    session.setPassword.mockResolvedValue('Include at least one digit.');
    type(q<HTMLInputElement>('input[name=new-password]'), 'nodigits');
    type(q<HTMLInputElement>('input[name=repeat-password]'), 'nodigits');
    await fixture.whenStable(); // the screen refreshes after typing, as in a browser
    q<HTMLFormElement>('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(q('[role=alert]')?.textContent).toContain('Include at least one digit.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('PLT-004 can sign out instead', async () => {
    const { fixture, q } = await render();
    q<HTMLButtonElement>('button.link').click();
    await fixture.whenStable();
    expect(session.signOut).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/sign-in');
  });
});
