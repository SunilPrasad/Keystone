import { TestBed } from '@angular/core/testing';
import { Me, Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { PlanRepository } from '../../../data/plan.repository';
import { PlatformRepository } from '../../../data/platform.repository';
import { RentalsRepository } from '../../../data/rentals.repository';
import { fakePlan, fakePlatform } from '../../../testing/fake-platform';
import { fakeRentals } from '../../../testing/fake-rentals';
import { fakeSession, lhsAdmin } from '../../../testing/fake-session';
import { PlanPage } from './plan.page';

const manager = (): Me => {
  const me = lhsAdmin();
  return { ...me, memberships: [{ ...me.memberships[0], role: 'manager', canWrite: false }] };
};

describe('Plan tab (RNT-OV-006, RNT-OV-004, PLT-015)', () => {
  async function render(
    me: Me,
    platform = fakePlatform(),
    plan = fakePlan({ settings: { dealLoggingStart: '2026-11-01' } }),
  ) {
    TestBed.configureTestingModule({
      imports: [PlanPage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', me) },
        { provide: RentalsRepository, useValue: fakeRentals() },
        { provide: PlanRepository, useValue: plan },
        { provide: PlatformRepository, useValue: platform },
      ],
    });
    const ctx = TestBed.inject(TeamContext);
    ctx.setToday('2026-12-10');
    ctx.month.set('2026-12-01');
    const fixture = TestBed.createComponent(PlanPage);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, platform, plan, fixture };
  }

  it('RNT-TGT-004 lists each month of the financial year with its target', async () => {
    const { el } = await render(lhsAdmin());
    const rows = el.querySelectorAll('ks-plan-months-card tbody tr');
    expect(rows.length).toBe(12);
    const december = el.querySelector('[data-month="2026-12-01"]')?.textContent ?? '';
    expect(december).toContain('Dec-26');
    expect(december).toContain('₹4,20,000');
  });

  it('RNT-TGT-001 months before deal logging show their typed history', async () => {
    const { el } = await render(lhsAdmin());
    expect(el.querySelector('[data-month="2026-10-01"]')?.textContent).toContain('not typed');
    expect(el.querySelector('[data-month="2026-12-01"]')?.textContent).toContain('deals');
  });

  it('PLT-015 a locked month offers Unlock instead of Edit', async () => {
    const { el } = await render(lhsAdmin(), fakePlatform({ locked: ['2026-11-01'] }));
    const november = el.querySelector('[data-month="2026-11-01"]')?.textContent ?? '';
    expect(november).toContain('Locked');
    expect(november).toContain('Unlock');
    expect(november).not.toContain('Edit');
  });

  it('PLT-015 Lock locks the month', async () => {
    const { el, platform, fixture } = await render(lhsAdmin());
    const lock = [
      ...el.querySelectorAll<HTMLButtonElement>('[data-month="2026-12-01"] button'),
    ].find((b) => b.textContent?.trim() === 'Lock');
    lock?.click();
    await fixture.whenStable();
    expect(platform.lockMonth).toHaveBeenCalledWith('team1', '2026-12-01');
  });

  it('RNT-OV-004 shows the roster with fixed pay from its month', async () => {
    const { el } = await render(lhsAdmin());
    const card = el.querySelector('ks-plan-roster-card')?.textContent ?? '';
    expect(card).toContain('Asha Kulkarni');
    expect(card).toContain('Add a person');
  });

  it('CFG-004 shows the team settings in force', async () => {
    const { el } = await render(lhsAdmin());
    const card = el.querySelector('ks-plan-settings-card')?.textContent ?? '';
    expect(card).toContain('Tuesday');
    expect(card).toContain('40% of brokerage');
    expect(card).toContain('₹20,000');
  });

  it('RNT-OV-007 a manager reads the plan but changes nothing', async () => {
    const { el } = await render(manager());
    expect(el.textContent).toContain('Read only');
    expect(el.querySelectorAll('ks-plan-months-card button').length).toBe(0);
    expect(el.textContent).not.toContain('Add a person');
    expect(el.textContent).not.toContain('Change from this month');
  });
});
