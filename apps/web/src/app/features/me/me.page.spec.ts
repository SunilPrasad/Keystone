import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Me, Session } from '../../core/session';
import { fakeSession, lhsAdmin } from '../../testing/fake-session';
import { MePage } from './me.page';

describe('You are signed in page (PLT-009)', () => {
  async function render(me: Me) {
    TestBed.configureTestingModule({
      imports: [MePage],
      providers: [provideRouter([]), { provide: Session, useValue: fakeSession('ready', me) }],
    });
    const fixture = TestBed.createComponent(MePage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('PLT-009 shows the person, their company, team and role', async () => {
    const el = await render(lhsAdmin());
    expect(el.textContent).toContain('Sunil Prasad');
    expect(el.textContent).toContain('sunil');
    expect(el.textContent).toContain('LHS');
    const row = el.querySelector('tbody tr')?.textContent ?? '';
    expect(row).toContain('Rentals');
    expect(row).toContain('Admin');
    expect(row).toContain('Yes');
  });

  it("PLT-009 uses the company's own name for a role", async () => {
    const el = await render(
      lhsAdmin({
        memberships: [
          {
            teamId: 'team1',
            teamName: 'Rentals',
            name: 'A',
            role: 'executive',
            canWrite: false,
            seesFrom: null,
          },
        ],
      }),
    );
    expect(el.querySelector('tbody tr')?.textContent).toContain('Sales Executive');
  });

  it('SEC-010 warns an admin that admin rights are off without the second step (D-024)', async () => {
    const el = await render(lhsAdmin({ twoStepDone: false }));
    expect(el.querySelector('.note')?.textContent).toContain('Admin rights are off');
  });

  it('SEC-010 shows no warning once the second step is done, or for someone who is not an admin', async () => {
    expect((await render(lhsAdmin({ twoStepDone: true }))).querySelector('.note')).toBeNull();
    TestBed.resetTestingModule();
    const el = await render(
      lhsAdmin({
        memberships: [
          {
            teamId: 'team1',
            teamName: 'Rentals',
            name: 'A',
            role: 'manager',
            canWrite: false,
            seesFrom: null,
          },
        ],
      }),
    );
    expect(el.querySelector('.note')).toBeNull();
  });
});
