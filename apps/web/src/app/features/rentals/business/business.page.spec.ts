import { TestBed } from '@angular/core/testing';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { FunnelRepository } from '../../../data/funnel.repository';
import { RentalsRepository } from '../../../data/rentals.repository';
import {
  coordinatorMonth,
  fakeFunnel,
  funnelMonth,
  postingsMonths,
} from '../../../testing/fake-funnel';
import { fakeRentals, summary } from '../../../testing/fake-rentals';
import { fakeSession, lhsAdmin, type } from '../../../testing/fake-session';
import { BusinessPage } from './business.page';

type Role = 'admin' | 'manager' | 'coordinator' | 'executive';

describe('Business tab (spec 12)', () => {
  async function render(role: Role = 'admin', funnel = fakeFunnel(), canWrite = true) {
    const me = lhsAdmin({
      memberships: [
        { teamId: 'team1', teamName: 'Rentals', name: 'P', role, canWrite, seesFrom: null },
      ],
    });
    const rentals = fakeRentals();
    rentals.monthSummary.mockImplementation(async (_t, month) =>
      summary({ month, target: 525000 }),
    );
    TestBed.configureTestingModule({
      imports: [BusinessPage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', me) },
        { provide: RentalsRepository, useValue: rentals },
        { provide: FunnelRepository, useValue: funnel },
      ],
    });
    const ctx = TestBed.inject(TeamContext);
    ctx.setToday('2026-12-10');
    ctx.month.set('2026-12-01');
    const fixture = TestBed.createComponent(BusinessPage);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, fixture, funnel };
  }
  const text = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const kpi = (el: HTMLElement, stage: string) =>
    text(el.querySelector(`ks-count-cards [data-stage="${stage}"]`));
  const buttons = (el: HTMLElement) => [...el.querySelectorAll('button')].map((b) => text(b));

  it('RNT-FUN-011 loads the financial year up to the running month', async () => {
    const { funnel } = await render();
    expect(funnel.month).toHaveBeenCalledTimes(9); // Apr–Dec
  });

  it('RNT-FUN-004 count cards: plan worked back from the target, with the gap', async () => {
    const { el } = await render();
    expect(kpi(el, 'offers')).toContain('plan 36'); // ₹5,25,000 → 27 deals → 36 offers
    expect(kpi(el, 'leads')).toContain('plan 225');
    expect(kpi(el, 'visited')).toContain('36'); // 20 + 16: the coordinators' sum
    expect(kpi(el, 'scheduled')).toContain('counted, not planned');
  });

  it('RNT-FUN-001 flags counts out of order without refusing them', async () => {
    const funnel = fakeFunnel((m) =>
      funnelMonth({
        month: m,
        team: {
          postings: 20,
          leads: 30,
          prospects: 45,
          scheduled: 10,
          verified: false,
          entered: true,
        },
      }),
    );
    const { el } = await render('admin', funnel);
    expect(kpi(el, 'leads')).toContain('Check these numbers');
    expect(kpi(el, 'prospects')).toContain('Check these numbers');
    expect(kpi(el, 'postings')).not.toContain('Check these numbers');
  });

  it('RNT-FUN-003 conversion grid: 76 of 200 leads is 38%, amber, and the weakest step is named', async () => {
    const { el } = await render();
    const row = el.querySelector('ks-conversion-grid [data-step="leads"]');
    expect(text(row)).toContain('38%');
    expect(row?.querySelector('.cell')?.classList).toContain('amber');
    expect(text(el.querySelector('ks-conversion-grid .weak'))).toContain('Weakest step:');
  });

  it('RNT-FUN-003 agent clients are shown apart', async () => {
    const { el } = await render();
    expect(text(el.querySelector('.agr'))).toContain('AGR visited4'); // 3 + 1
  });

  it('RNT-FUN-011 a coordinator sees every row, and only their own has "Enter my counts"', async () => {
    const funnel = fakeFunnel((m) =>
      funnelMonth({
        month: m,
        coordinators: [
          coordinatorMonth({ mine: true }),
          coordinatorMonth({ rosterId: 'c2', name: 'Nikhil More' }),
        ],
      }),
    );
    const { el } = await render('coordinator', funnel);
    const rows = el.querySelectorAll('ks-coordinator-table tbody tr');
    expect(rows.length).toBe(2);
    expect(text(rows[0])).toContain('Enter my counts');
    expect(text(rows[1])).not.toContain('Enter');
    expect(buttons(el)).toContain('Team counts');
    expect(buttons(el)).not.toContain('Benchmarks');
  });

  it('PLT-005 a coordinator without "can enter data" gets no forms', async () => {
    const funnel = fakeFunnel((m) =>
      funnelMonth({ month: m, coordinators: [coordinatorMonth({ mine: true })] }),
    );
    const { el } = await render('coordinator', funnel, false);
    expect(buttons(el)).not.toContain('Team counts');
    expect(buttons(el)).not.toContain('Enter my counts');
  });

  it("RNT-FUN-008 an admin may enter anyone's counts, edit benchmarks and split the plan", async () => {
    const { el } = await render('admin');
    expect(buttons(el).filter((b) => b === 'Enter counts').length).toBe(2);
    expect(buttons(el)).toEqual(
      expect.arrayContaining(['Team counts', 'Benchmarks', 'Plan split']),
    );
  });

  it('RNT-FUN-002 flags deals with no coordinator', async () => {
    const { el } = await render(
      'admin',
      fakeFunnel((m) => funnelMonth({ month: m, unassigned: 1 })),
    );
    expect(text(el.querySelector('ks-coordinator-table .flag'))).toContain(
      '1 deal has no coordinator named',
    );
  });

  it("RNT-FUN-011 an executive sees no team count or other person's figure", async () => {
    const { el } = await render(
      'executive',
      fakeFunnel(() => null),
      false,
    );
    expect(el.querySelector('ks-count-cards')).toBeNull();
    expect(el.querySelector('ks-coordinator-table')).toBeNull();
  });

  it('RNT-FUN-001 team counts: whole numbers only, then saved through the repository', async () => {
    const { el, fixture, funnel } = await render('manager');
    (
      [...el.querySelectorAll('button')].find((b) => text(b) === 'Team counts') as HTMLButtonElement
    ).click();
    await fixture.whenStable();
    const dialog = document.querySelector('ks-counts-dialog')!;
    const leads = dialog.querySelector('input[name="leads"]') as HTMLInputElement;
    type(leads, '2.5');
    (dialog.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(text(dialog.querySelector('[role="alert"]'))).toContain('whole numbers only');
    expect(funnel.saveTeamCounts).not.toHaveBeenCalled();
    expect(dialog.textContent).not.toContain('Verified by an admin'); // only admins verify
    type(leads, '210');
    (dialog.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(funnel.saveTeamCounts).toHaveBeenCalledWith(
      'team1',
      '2026-12-01',
      expect.objectContaining({ leads: 210, postings: 28 }),
    );
  });
  describe('postings balance (RNT-FUN-009, D-040)', () => {
    const card = (el: HTMLElement) => el.querySelector('ks-postings-balance') as HTMLElement | null;
    const cells = (r: Element | null) =>
      [...(r?.querySelectorAll('td') ?? [])].map((c) => text(c)).join(' ');
    const tile = (el: HTMLElement, k: string) =>
      text(card(el)?.querySelector(`[data-tile="${k}"]`));
    const submit = async (fixture: { whenStable: () => Promise<unknown> }) => {
      (
        document.querySelector('ks-counts-dialog button[type="submit"]') as HTMLButtonElement
      ).click();
      await fixture.whenStable();
    };

    it('RNT-FUN-009 one team balance: 60 − 15 = 45, + 20 − 18 = 47, − 28 = 19; at the planned 29 a month it lasts 0.7 months, low', async () => {
      const { el } = await render();
      const rows = [...card(el)!.querySelectorAll('tbody tr')].map(cells);
      expect(rows).toEqual(['Oct-26 60 0 15 45', 'Nov-26 45 20 18 47', 'Dec-26 47 0 28 19']);
      expect(tile(el, 'left')).toContain('Running low · Left after Dec-26');
      expect(tile(el, 'left')).toContain('19 postings');
      expect(tile(el, 'runway')).toContain('0.7 months');
      expect(tile(el, 'pace')).toContain('Planned pace');
      expect(tile(el, 'pace')).toContain('29 a month');
    });

    it('RNT-FUN-009 a month with no postings entered shows a dash and is counted as 0', async () => {
      const p = postingsMonths({
        months: [
          { month: '2026-11-01', opening: 60, added: 0, used: 18 },
          { month: '2026-12-01', opening: null, added: 0, used: null },
        ],
      });
      const { el } = await render('admin', fakeFunnel(undefined, p));
      expect(cells(card(el)!.querySelector('[data-month="2026-12-01"]'))).toBe('Dec-26 42 0 — 42');
      expect(text(card(el))).toContain('Postings not entered for Dec-26, so counted as 0 used');
    });

    it('RNT-FUN-009 not started: says how to start; the form asks for the opening and saves it', async () => {
      const funnel = fakeFunnel(undefined, postingsMonths({ start: null, months: [] }));
      const { el, fixture } = await render('manager', funnel);
      expect(text(card(el))).toContain('No postings balance yet');
      (
        [...card(el)!.querySelectorAll('button')].find(
          (b) => text(b) === 'Postings balance',
        ) as HTMLButtonElement
      ).click();
      await fixture.whenStable();
      const dialog = document.querySelector('ks-counts-dialog')!;
      await submit(fixture);
      expect(text(dialog.querySelector('[role="alert"]'))).toContain('Type the opening balance');
      type(dialog.querySelector('input[name="opening"]') as HTMLInputElement, '60');
      await submit(fixture);
      expect(funnel.savePostingsBalance).toHaveBeenCalledWith('team1', '2026-12-01', 60, null);
    });

    it('RNT-FUN-009 after the start month only "Added" is typed; the opening carries forward', async () => {
      const funnel = fakeFunnel();
      const { el, fixture } = await render('coordinator', funnel);
      (
        [...card(el)!.querySelectorAll('button')].find(
          (b) => text(b) === 'Postings balance',
        ) as HTMLButtonElement
      ).click();
      await fixture.whenStable();
      const dialog = document.querySelector('ks-counts-dialog')!;
      expect(dialog.querySelector('input[name="opening"]')).toBeNull();
      expect(dialog.textContent).toContain('started in Oct-26');
      type(dialog.querySelector('input[name="added"]') as HTMLInputElement, '25');
      await submit(fixture);
      expect(funnel.savePostingsBalance).toHaveBeenCalledWith('team1', '2026-12-01', null, 25);
    });

    it('RNT-FUN-009 no "Postings balance" button without "can enter data"', async () => {
      const { el } = await render('coordinator', fakeFunnel(), false);
      expect(card(el)).not.toBeNull();
      expect([...card(el)!.querySelectorAll('button')].length).toBe(0);
    });
  });
});
