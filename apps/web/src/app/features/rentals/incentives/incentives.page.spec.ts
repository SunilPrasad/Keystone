import { TestBed } from '@angular/core/testing';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { IncentiveRepository } from '../../../data/incentive.repository';
import { fakeIncentive, incentiveMonth, incentivePerson } from '../../../testing/fake-incentive';
import { fakeSession, lhsAdmin } from '../../../testing/fake-session';
import { IncentivesPage } from './incentives.page';

describe('Incentives tab (SRS §3.9, RNT-INC-005)', () => {
  async function render(people = [incentivePerson({ value: 175000 })]) {
    TestBed.configureTestingModule({
      imports: [IncentivesPage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', lhsAdmin()) },
        {
          provide: IncentiveRepository,
          useValue: fakeIncentive((m) => incentiveMonth({ month: m, people })),
        },
      ],
    });
    const ctx = TestBed.inject(TeamContext);
    ctx.setToday('2026-12-10');
    ctx.month.set('2026-12-01');
    const fixture = TestBed.createComponent(IncentivesPage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('RNT-INC-002 shows plan, levels, so far, zone and the incentive', async () => {
    const el = await render();
    const row = el.querySelector('[data-person="se1"]')?.textContent ?? '';
    expect(row).toContain('Revenue slab');
    expect(row).toContain('₹1.25L / ₹1.75L / ₹2.5L');
    expect(row).toContain('Good');
    expect(row).toContain('₹7,500');
  });

  it('RNT-INC-001 says why there is no figure', async () => {
    const el = await render([incentivePerson({ seat: 'coordinator', value: 4, x: null })]);
    expect(el.querySelector('[data-person="se1"]')?.textContent).toContain('No target x set');
  });

  it('RNT-INC-007 totals the incentives of everyone shown', async () => {
    const el = await render([
      incentivePerson({ value: 175000 }),
      incentivePerson({ rosterId: 'se2', value: 250000 }),
    ]);
    expect(el.querySelector('tfoot')?.textContent).toContain('₹22,500');
  });
});
