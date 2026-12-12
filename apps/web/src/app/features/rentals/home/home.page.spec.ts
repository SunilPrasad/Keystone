import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { FunnelRepository } from '../../../data/funnel.repository';
import { RentalsRepository } from '../../../data/rentals.repository';
import { fakeSession, lhsAdmin } from '../../../testing/fake-session';
import { deal, fakeRentals, summary } from '../../../testing/fake-rentals';
import { coordinatorMonth, fakeFunnel, funnelMonth } from '../../../testing/fake-funnel';
import { IncentiveRepository } from '../../../data/incentive.repository';
import { fakeIncentive, incentiveMonth, incentivePerson } from '../../../testing/fake-incentive';
import { HomePage } from './home.page';

/** Brokerage by month for the fake: Apr–Nov ₹4,00,000 each, Dec ₹2,10,000. */
function yearRentals(over: Parameters<typeof summary>[0] = {}) {
  const rentals = fakeRentals([deal(), deal({ id: 'd2', dealType: 'Intake', net: 15000 })]);
  rentals.monthSummary.mockImplementation(async (_t, month) =>
    summary({
      month,
      brokerage: month < '2026-12-01' ? 400000 : month === '2026-12-01' ? 210000 : 0,
      ...over,
    }),
  );
  return rentals;
}

describe('Rentals Home, team view (old app layout)', () => {
  async function render(
    rentals = yearRentals(),
    month = '2026-12-01',
    admin = true,
    funnel = fakeFunnel(),
    incentive = fakeIncentive(),
  ) {
    const me = admin
      ? lhsAdmin({ twoStepDone: true })
      : lhsAdmin({
          memberships: [
            {
              teamId: 'team1',
              teamName: 'Rentals',
              name: 'R',
              role: 'executive',
              canWrite: false,
              seesFrom: null,
            },
          ],
        });
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', me) },
        { provide: RentalsRepository, useValue: rentals },
        { provide: FunnelRepository, useValue: funnel },
        { provide: IncentiveRepository, useValue: incentive },
      ],
    });
    const ctx = TestBed.inject(TeamContext);
    ctx.setToday('2026-12-10');
    ctx.month.set(month);
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }
  const tile = (el: HTMLElement, label: string) =>
    [...el.querySelectorAll('ks-stat-tile')]
      .map((t) => t.textContent?.replace(/\s+/g, ' ').trim() ?? '')
      .find((t) => t.startsWith(label)) ?? '';
  const cell = (el: HTMLElement, title: string) =>
    [...el.querySelectorAll('ks-till-date-card .cell')].find(
      (c) => c.querySelector('h4')?.textContent?.trim() === title,
    );

  it('RNT-TGT-007 loads the whole financial year, Apr to Mar', async () => {
    const rentals = yearRentals();
    await render(rentals);
    expect(rentals.monthSummary).toHaveBeenCalledTimes(12);
    expect(rentals.monthSummary.mock.calls.map((c) => c[1])).toContain('2027-03-01');
  });

  it('RNT-TGT-006 till-date card: target by pace, done and pending, red when behind', async () => {
    const el = await render(yearRentals({ brokerage: 50000 }));
    expect(cell(el, 'MTD target (pace)')?.textContent).toContain('₹1.29L'); // 4,20,000 × 8 ÷ 26
    expect(cell(el, 'MTD pending')?.classList).toContain('neg');
  });

  it('RNT-TGT-006 till-date card: green when ahead', async () => {
    const el = await render();
    expect(cell(el, 'MTD pending')?.classList).toContain('pos');
    expect(cell(el, 'MTD pending')?.textContent).toContain('+₹80.8k');
  });

  it("RNT-TGT-006 shows the old app's tiles in its order", async () => {
    const el = await render();
    const labels = [...el.querySelectorAll('ks-stat-tile h4')].map((h) => h.textContent?.trim());
    expect(labels).toEqual([
      'Dec-26 deal-done brokerage',
      'Pod zone',
      'MTD pace',
      'Still needed this month',
      'YTD vs target (closed months)',
      'Required run-rate',
      'vs finance budget',
      'FY landing at current run-rate',
    ]);
  });

  it('RNT-TGT-007 YTD tile counts closed months only', async () => {
    const el = await render();
    expect(tile(el, 'YTD vs target')).toContain('₹32L of ₹33.6L through Nov-26');
  });

  it('RNT-TGT-006 a past month shows the month variance', async () => {
    const el = await render(yearRentals(), '2026-11-01');
    expect(tile(el, 'Month variance')).toContain('−₹20k');
    expect(tile(el, 'MTD pace')).toBe('');
  });

  it('RNT-OV-007 a sales executive sees no budget, Pod Pay or deal mix', async () => {
    const el = await render(yearRentals({ podPay: null, levels: null }), '2026-12-01', false);
    expect(tile(el, 'vs finance budget')).toBe('');
    expect(el.textContent).not.toContain('Pod Pay');
    expect(el.querySelector('ks-deal-mix')).toBeNull();
  });

  it('RNT-TGT-007 month table: twelve months and an FY total, chosen month highlighted', async () => {
    const el = await render();
    const rows = el.querySelectorAll('ks-month-table tbody tr');
    expect(rows.length).toBe(13);
    expect(el.querySelector('ks-month-table tr.hl')?.textContent).toContain('Dec-26');
  });

  it('RNT-DEAL-002 deal mix: deals by type with net brokerage', async () => {
    const el = await render();
    const text = el.querySelector('ks-deal-mix')?.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(text).toContain('Direct-Portfolio');
    expect(text).toContain('Intake');
    expect(text).toContain('₹45k');
  });

  // Spec 12 on Home: the depth gate on the Pod zone tile and the coordinator cards
  it('RNT-FUN-007 Pod zone tile shows the depth gate', async () => {
    const funnel = fakeFunnel((m) =>
      funnelMonth({ month: m, coordinators: [coordinatorMonth({ visited: 20, snt: 104 })] }),
    );
    const el = await render(yearRentals(), '2026-12-01', true, funnel);
    expect(tile(el, 'Pod zone')).toContain('depth gate open'); // 104 ÷ 20 = 5.2
  });

  it('RNT-FUN-007 depth below the gate is a warning only, never "no incentive"', async () => {
    const funnel = fakeFunnel((m) =>
      funnelMonth({ month: m, coordinators: [coordinatorMonth({ visited: 10, snt: 46 })] }),
    );
    const el = await render(yearRentals(), '2026-12-01', true, funnel);
    expect(tile(el, 'Pod zone')).toContain('depth below 5 — warning only, incentive paid');
    expect(tile(el, 'Pod zone')).not.toMatch(/no incentive/i);
    expect(el.querySelector('ks-coordinator-cards')?.textContent).not.toMatch(/no incentive/i);
    expect(el.querySelector('ks-coordinator-cards')?.textContent).toContain('4.6× warning');
  });

  it('RNT-FUN-005 coordinator cards as in the old app: team card, then each coordinator (SRS §3.3)', async () => {
    const el = await render();
    expect(el.querySelector('ks-coordinator-cards h3')?.textContent).toContain(
      'Coordinators — Dec-26',
    );
    expect(el.querySelector('ks-coordinator-cards h3')?.textContent).toContain(
      'expected by working day 8 of 26',
    );
    const cards = [...el.querySelectorAll('ks-coordinator-cards article')].map(
      (c) => c.textContent?.replace(/\s+/g, ' ') ?? '',
    );
    expect(cards.length).toBe(3);
    expect(cards[0]).toContain('Team — all coordinators');
    expect(cards[0]).toContain('Postings'); // the team card has all seven stages
    expect(cards[1]).toContain('Meera Joshi · 50% of plan');
    expect(cards[1]).toContain('Offers 18 / 4'); // plan 14 × 8 of 26 working days = 4 expected by today
    expect(cards[1]).toContain('5.2× on target');
    expect(cards[1]).toContain('Weakest step:');
    expect(cards[2]).toContain('4.4× warning'); // 70 ÷ 16
    expect(cards[2]).toContain('4 more offers (0.2/day)'); // plan 14, done 10, 18 working days left
  });

  it('RNT-FUN-002 a coordinator sees only their own card, no team card and no unassigned flag', async () => {
    const funnel = fakeFunnel((m) =>
      funnelMonth({
        month: m,
        unassigned: 1,
        coordinators: [
          coordinatorMonth({ mine: true }),
          coordinatorMonth({ rosterId: 'c2', name: 'Nikhil More' }),
        ],
      }),
    );
    const me = {
      teamId: 'team1',
      teamName: 'Rentals',
      name: 'Meera',
      role: 'coordinator' as const,
      canWrite: true,
      seesFrom: null,
    };
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', lhsAdmin({ memberships: [me] })) },
        { provide: RentalsRepository, useValue: yearRentals() },
        { provide: FunnelRepository, useValue: funnel },
        { provide: IncentiveRepository, useValue: fakeIncentive() },
      ],
    });
    TestBed.inject(TeamContext).setToday('2026-12-10');
    TestBed.inject(TeamContext).month.set('2026-12-01');
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const cards = el.querySelectorAll('ks-coordinator-cards article');
    expect(cards.length).toBe(1);
    expect(cards[0].textContent).toContain('(you)');
    expect(el.querySelector('ks-coordinator-cards .flag')).toBeNull();
  });

  it('RNT-FUN-006 a past month shows the month plan, not expected by today', async () => {
    const el = await render(yearRentals(), '2026-11-01');
    expect(el.querySelector('ks-coordinator-cards h3')?.textContent).toContain('month plan');
  });

  it('RNT-FUN-002 flags deals with no coordinator for admins', async () => {
    const funnel = fakeFunnel((m) => funnelMonth({ month: m, unassigned: 2 }));
    const el = await render(yearRentals(), '2026-12-01', true, funnel);
    expect(el.querySelector('ks-coordinator-cards .flag')?.textContent).toContain(
      '2 deals have no coordinator named',
    );
  });

  it('RNT-OV-007 a sales executive gets no funnel and no coordinator cards', async () => {
    const funnel = fakeFunnel();
    const el = await render(
      yearRentals({ podPay: null, levels: null }),
      '2026-12-01',
      false,
      funnel,
    );
    expect(funnel.month).not.toHaveBeenCalled();
    expect(el.querySelector('ks-coordinator-cards')).toBeNull();
  });
  // ---- My incentive (spec 16) and Where X stands (spec 17) ----
  const txt = (n: Element | null | undefined) => n?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const tileText = (n: Element | null) =>
    [...(n?.querySelectorAll('h4, .big, .ln') ?? [])].map(txt).join(' ');
  const withPeople = (...people: ReturnType<typeof incentivePerson>[]) =>
    fakeIncentive((m) => incentiveMonth({ month: m, people }));
  const priya = (over: Parameters<typeof incentivePerson>[0] = {}) =>
    incentivePerson({
      rosterId: 'm1',
      name: 'Priya',
      seat: 'manager',
      kind: 'pod',
      mine: true,
      base: 75000,
      fixed: 75000,
      value: 0,
      podDeals: 0,
      ...over,
    });

  it('RNT-INC-006 My incentive: a manager with nothing closed yet, as in the old app', async () => {
    const el = await render(yearRentals(), '2026-12-01', true, fakeFunnel(), withPeople(priya()));
    const card = el.querySelector('ks-my-incentive');
    expect(txt(card?.querySelector('.eyebrow'))).toBe('My incentive · Dec-26 · Priya');
    expect(txt(card?.querySelector('.headline'))).toBe(
      'Pod is ₹3.75L from your incentive starting and ₹5.25L from Target (₹12,500)',
    );
    expect(txt(card?.querySelector('.foot'))).toBe(
      'Based on ₹75,000 pod fixed pay: 5% of brokerage from 5× to 7× · +₹5,000 at 7× · 10% from 7× to 10× · 15% above 10× · no cap',
    );
    expect(card?.querySelector('ks-chart')).not.toBeNull();
    expect(txt(card?.querySelector('.chip.zone'))).toBe('Poor');
    // My incentive comes first on Home, then Where X stands, then the team view
    const order = [
      ...el.querySelectorAll('ks-my-incentive, ks-where-stands, ks-till-date-card'),
    ].map((n) => n.tagName.toLowerCase());
    expect(order).toEqual(['ks-my-incentive', 'ks-where-stands', 'ks-till-date-card']);
  });

  it('RNT-INC-005 My incentive: an executive past Target; Pod Pay hidden leaves no fixed figure', async () => {
    const ravi = incentivePerson({ mine: true, value: 200000 });
    let el = await render(yearRentals(), '2026-12-01', false, fakeFunnel(), withPeople(ravi));
    expect(txt(el.querySelector('ks-my-incentive .headline'))).toBe(
      '₹50k more to Excellent (₹15,000)',
    );
    expect(txt(el.querySelector('ks-my-incentive .sub'))).toContain('₹10,000 earned so far');
    TestBed.resetTestingModule();
    el = await render(
      yearRentals(),
      '2026-12-01',
      true,
      fakeFunnel(),
      withPeople(priya({ fixed: null, mine: false })),
    );
    expect(txt(el.querySelector('ks-my-incentive .foot'))).not.toContain('75,000');
  });

  it('RNT-INC-004 My incentive: depth below the gate is a warning chip, incentive still paid', async () => {
    const el = await render(
      yearRentals(),
      '2026-12-01',
      true,
      fakeFunnel(),
      withPeople(priya({ depthVisited: 10, depthSnt: 42 })),
    );
    expect(txt(el.querySelector('ks-my-incentive .chip.warn'))).toBe(
      'Depth 4.2× · depth below 5 — warning only, incentive paid',
    );
  });

  it('RNT-INC-003 My incentive: a coordinator with no target x; only an admin may set it', async () => {
    const meera = incentivePerson({ rosterId: 'c1', name: 'Meera', seat: 'coordinator', value: 3 });
    let el = await render(yearRentals(), '2026-12-01', true, fakeFunnel(), withPeople(meera));
    expect(txt(el.querySelector('ks-my-incentive .flag'))).toContain(
      'No target x is set for Meera for Dec-26 yet',
    );
    expect(
      [...el.querySelectorAll('ks-my-incentive button')].some((b) => txt(b) === 'Set target x'),
    ).toBe(true);
    TestBed.resetTestingModule();
    el = await render(
      yearRentals(),
      '2026-12-01',
      false,
      fakeFunnel(),
      withPeople({ ...meera, mine: true }),
    );
    expect(
      [...el.querySelectorAll('ks-my-incentive button')].some((b) => txt(b) === 'Set target x'),
    ).toBe(false);
  });

  it('RNT-INC-003 My incentive: a coordinator on x = 12 with 9 points', async () => {
    const el = await render(
      yearRentals(),
      '2026-12-01',
      false,
      fakeFunnel(),
      withPeople(
        incentivePerson({
          rosterId: 'c1',
          name: 'Meera',
          seat: 'coordinator',
          mine: true,
          value: 9,
          x: 12,
        }),
      ),
    );
    expect(txt(el.querySelector('ks-my-incentive .headline'))).toBe(
      'You are 3 points from Target — that takes you from ₹500 to ₹7,000',
    );
  });

  it('RNT-INC-005 My incentive: an admin picks whose incentive to see', async () => {
    const el = await render(
      yearRentals(),
      '2026-12-01',
      true,
      fakeFunnel(),
      withPeople(priya({ mine: false }), incentivePerson()),
    );
    expect(el.querySelector('ks-my-incentive mat-select')).not.toBeNull();
  });

  it('RNT-INC-002 a closer not in Pod Pay has no incentive plan (D-022)', async () => {
    const el = await render(
      yearRentals(),
      '2026-12-01',
      true,
      fakeFunnel(),
      withPeople(incentivePerson({ kind: 'none' })),
    );
    expect(txt(el.querySelector('ks-my-incentive .flag'))).toContain('No incentive plan');
    expect(el.querySelector('ks-my-incentive ks-chart')).toBeNull();
  });

  it('RNT-HOME-001 Where X stands: nothing typed yet, plan from the own Target level (old screenshot)', async () => {
    const el = await render(yearRentals(), '2026-12-01', true, fakeFunnel(), withPeople(priya()));
    const ws = el.querySelector('ks-where-stands')!;
    expect(txt(ws.querySelector('h2'))).toBe('Where Priya stands');
    expect(txt(ws.querySelector('.lead'))).toBe(
      'Dec-26 · target ₹5.25L · working day 8 of 26 (Tuesday off)',
    );
    const t = (k: string) => tileText(ws.querySelector(`[data-tile="${k}"]`));
    expect(t('visited')).toContain(
      'Enter your day-end counts to see where you stand month target 36',
    );
    expect(t('depth')).toContain('Enter visits and show & tells to see this');
    expect(t('deals')).toBe(
      'Deals closed VS PACE −8 0 closed vs 8 expected by today month target 27 the pod closed 0',
    );
    expect(ws.querySelector('[data-tile="deals"]')?.classList).toContain('bad');
    expect(txt(ws.querySelector('button'))).toBe('Enter my day-end counts');
  });

  it('RNT-HOME-001 Where X stands: counts against expected by today', async () => {
    const el = await render(
      yearRentals(),
      '2026-12-01',
      true,
      fakeFunnel(),
      withPeople(
        priya({
          counts: {
            visited: 12,
            snt: 64,
            offers: 9,
            activeOffers: 3,
            hotProspects: 8,
            updatedAt: '2026-12-09T10:00:00Z',
          },
        }),
      ),
    );
    const t = (k: string) => el.querySelector(`ks-where-stands [data-tile="${k}"]`);
    expect(tileText(t('visited'))).toContain('+1 12 done vs 11 expected by today');
    expect(t('visited')?.classList).toContain('ok');
    expect(txt(t('depth'))).toContain('5.3×');
    expect(t('hot')?.classList).toContain('warn');
  });

  it('RNT-HOME-003 Do next (SRS §3.4 part 1): the largest shortfall first, two more after it', async () => {
    const el = await render(
      yearRentals(),
      '2026-12-01',
      true,
      fakeFunnel(),
      withPeople(
        priya({
          counts: {
            visited: 12,
            snt: 64,
            offers: 9,
            activeOffers: 3,
            hotProspects: 8,
            updatedAt: '2026-12-09T10:00:00Z',
          },
        }),
      ),
    );
    const next = el.querySelector('ks-where-stands [data-do-next]');
    expect(txt(next)).toContain(
      'Do next: Deals are 8 behind pace: push your 3 active offers to token',
    );
    expect(txt(next)).toContain('Also: add 2 hot prospects · send 2 more offers');
  });

  it('RNT-HOME-004 Money (SRS §3.4 part 3): target to date, booked and the gap in deals', async () => {
    const el = await render(yearRentals(), '2026-12-01', true, fakeFunnel(), withPeople(priya()));
    const money = tileText(el.querySelector('ks-where-stands [data-money]'));
    expect(money).toContain('Target to date ₹1,61,538 month target ₹5,25,000');
    expect(money).toContain('Booked ₹0 0% of pace');
    expect(money).toContain('Vs pace −₹1,61,538 ≈ 9 deals');
  });

  it('RNT-HOME-004 needed per month, and RNT-HOME-006 the own graph under the card', async () => {
    // Priya's Target level is ₹5.25L every month: ₹63L for the year, nothing booked, Jan–Mar left
    const el = await render(yearRentals(), '2026-12-01', true, fakeFunnel(), withPeople(priya()));
    expect(tileText(el.querySelector('ks-where-stands [data-needed]'))).toBe(
      'Needed per month ₹21,00,000 for the 3 months left · year target ₹63,00,000',
    );
    expect(el.querySelector('ks-where-stands ks-closer-year-chart')).not.toBeNull();
    TestBed.resetTestingModule();
    const past = await render(yearRentals(), '2026-11-01', true, fakeFunnel(), withPeople(priya()));
    expect(past.querySelector('ks-where-stands [data-needed]')).toBeNull();
  });

  it('RNT-HOME-003 Do next is hidden for a past month', async () => {
    const el = await render(yearRentals(), '2026-11-01', true, fakeFunnel(), withPeople(priya()));
    expect(el.querySelector('ks-where-stands [data-do-next]')).toBeNull();
  });

  it('RNT-HOME-002 Where X stands: an admin enters counts for someone; show & tells need a visit', async () => {
    const inc = withPeople(incentivePerson({ mine: false }));
    const el = await render(yearRentals(), '2026-12-01', true, fakeFunnel(), inc);
    const btn = el.querySelector('ks-where-stands button') as HTMLButtonElement;
    expect(txt(btn)).toBe('Enter counts for Ravi Deshmukh');
    btn.click();
    await new Promise((r) => setTimeout(r));
    const dialog = document.querySelector('ks-counts-dialog')!;
    const set = (name: string, v: string) => {
      const i = dialog.querySelector(`input[name="${name}"]`) as HTMLInputElement;
      i.value = v;
      i.dispatchEvent(new Event('input'));
    };
    set('snt', '20');
    (dialog.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r));
    expect(txt(dialog.querySelector('[role="alert"]'))).toBe(
      'Show & tells need at least one visit.',
    );
    expect(inc.saveCloserCounts).not.toHaveBeenCalled();
    set('visited', '5');
    (dialog.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 10));
    expect(inc.saveCloserCounts).toHaveBeenCalledWith('team1', 'se1', '2026-12-01', {
      visited: 5,
      snt: 20,
      offers: null,
      activeOffers: null,
      hotProspects: null,
    });
    // reloaded after saving: the chosen month's figures are asked for a second time
    const decemberLoads = () => inc.month.mock.calls.filter((call) => call[1] === '2026-12-01');
    await vi.waitFor(() => expect(decemberLoads()).toHaveLength(2));
  });

  it('RNT-HOME-001 a coordinator gets no Where X stands', async () => {
    const el = await render(
      yearRentals(),
      '2026-12-01',
      false,
      fakeFunnel(),
      withPeople(
        incentivePerson({
          rosterId: 'c1',
          name: 'Meera',
          seat: 'coordinator',
          mine: true,
          value: 3,
          x: 12,
        }),
      ),
    );
    expect(el.querySelector('ks-where-stands')).toBeNull();
  });
});
