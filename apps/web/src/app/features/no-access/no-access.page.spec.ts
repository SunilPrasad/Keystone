import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Session } from '../../core/session';
import { fakeSession, lhsAdmin } from '../../testing/fake-session';
import { NoAccessPage } from './no-access.page';

describe('No access page', () => {
  it('PLT-009 says why the person has no access and offers Sign out', async () => {
    const me = lhsAdmin({
      company: null,
      memberships: [],
      noAccessReason: 'Your login is not linked to a company yet.',
    });
    TestBed.configureTestingModule({
      imports: [NoAccessPage],
      providers: [provideRouter([]), { provide: Session, useValue: fakeSession('no-access', me) }],
    });
    const fixture = TestBed.createComponent(NoAccessPage);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Your login is not linked to a company yet.');
    expect(el.querySelector('button')?.textContent).toContain('Sign out');
  });
});
