import { TestBed } from '@angular/core/testing';
import { Session } from '../../core/session';
import { TeamContext } from '../../core/team-context';
import { PlatformRepository } from '../../data/platform.repository';
import { fakePlatform, member } from '../../testing/fake-platform';
import { fakeSession, lhsAdmin } from '../../testing/fake-session';
import { UsersPage } from './users.page';

describe('Users tab (PLT-011)', () => {
  async function render(platform = fakePlatform()) {
    TestBed.configureTestingModule({
      imports: [UsersPage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', lhsAdmin()) },
        { provide: PlatformRepository, useValue: platform },
      ],
    });
    TestBed.inject(TeamContext).setToday('2026-12-10');
    const fixture = TestBed.createComponent(UsersPage);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, platform };
  }

  it('PLT-003 lists each person and role, with what they may do', async () => {
    const platform = fakePlatform({
      members: [
        member(),
        member({
          id: 'm2',
          userId: null,
          name: 'Ravi Deshmukh',
          role: 'executive',
          canWrite: false,
          seesFrom: '2026-11-01',
        }),
      ],
    });
    const { el } = await render(platform);
    const ravi = el.querySelector('[data-member="m2"]')?.textContent ?? '';
    expect(ravi).toContain('Sales Executive');
    expect(ravi).toContain('Nov-26');
    expect(ravi).toContain('Not yet');
    expect(el.querySelector('[data-member="m1"]')?.textContent).toContain('Admin');
  });

  it('PLT-011 the login log says who did what for whom', async () => {
    const platform = fakePlatform({
      loginLog: [
        {
          id: 1,
          at: '2026-12-10T08:00:00Z',
          byUser: 'u1',
          action: 'grant_admin',
          targetLabel: 'Meera (meera@x.in)',
        },
      ],
    });
    const { el } = await render(platform);
    expect(el.textContent).toContain('Sunil Prasad — Gave the admin role to Meera (meera@x.in)');
  });
});
