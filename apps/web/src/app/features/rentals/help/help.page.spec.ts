import { TestBed } from '@angular/core/testing';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { IncentiveRepository } from '../../../data/incentive.repository';
import { PlanRepository } from '../../../data/plan.repository';
import { fakeIncentive, incentiveMonth, incentivePerson } from '../../../testing/fake-incentive';
import { fakePlan } from '../../../testing/fake-platform';
import { fakeSession, lhsAdmin } from '../../../testing/fake-session';
import { HelpPage } from './help.page';

describe('Help tab (SRS §3.14)', () => {
  it('RNT-HOME-005 states the pay terms from the plans in force, and the team settings', async () => {
    const people = [
      incentivePerson({ seat: 'manager', rosterId: 'm1' }),
      incentivePerson(),
      incentivePerson({ seat: 'coordinator', rosterId: 'c1' }),
    ];
    TestBed.configureTestingModule({
      imports: [HelpPage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', lhsAdmin()) },
        {
          provide: IncentiveRepository,
          useValue: fakeIncentive((m) => incentiveMonth({ month: m, people })),
        },
        { provide: PlanRepository, useValue: fakePlan() },
      ],
    });
    TestBed.inject(TeamContext).setToday('2026-12-10');
    const fixture = TestBed.createComponent(HelpPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const plans = [...el.querySelectorAll('[data-plan]')].map((p) => p.textContent ?? '');
    expect(plans).toHaveLength(3);
    expect(plans[1]).toContain('Sales Executive.');
    expect(plans[1]).toContain('5% of brokerage from Threshold to Target');
    expect(plans[1]).toContain('+₹5,000 on reaching Target');
    expect(plans[2]).toContain('₹500 a point');
    expect(el.textContent).toContain('Weekly off: Tuesday.');
    expect(el.textContent).toContain('40% of brokerage');
  });
});
