import { TestBed } from '@angular/core/testing';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { SourcingRepository } from '../../../data/sourcing.repository';
import { fakeSession, lhsAdmin } from '../../../testing/fake-session';
import { fakeSourcing, sourcingEntry } from '../../../testing/fake-sourcing';
import { SourcingPage } from './sourcing.page';

describe('Sourcing tab (spec 15)', () => {
  async function render(sourcing = fakeSourcing()) {
    TestBed.configureTestingModule({
      imports: [SourcingPage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', lhsAdmin()) },
        { provide: SourcingRepository, useValue: sourcing },
      ],
    });
    const ctx = TestBed.inject(TeamContext);
    ctx.setToday('2026-12-10');
    ctx.month.set('2026-12-01');
    const fixture = TestBed.createComponent(SourcingPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const tile = (label: string) =>
      [...el.querySelectorAll('ks-stat-tile')]
        .map((t) => [...t.children].map((c) => c.textContent?.trim()).join(' '))
        .find((text) => text.startsWith(label)) ?? '';
    return { el, fixture, sourcing, tile };
  }

  const two = () =>
    fakeSourcing(
      [
        sourcingEntry(),
        sourcingEntry({
          rosterId: 'r3',
          kind: 'direct',
          counts: { propSourced: 2, visitedProps: 2, hours: 1 },
        }),
      ],
      [
        { rosterId: 'r2', name: 'Ravi Deshmukh', mayEnter: true },
        { rosterId: 'r3', name: 'Neha Joshi', mayEnter: true },
      ],
    );

  it('RNT-SRC-002 the visit rate comes from the sums (AC-12.1)', async () => {
    const { tile } = await render(two());
    expect(tile('Properties sourced')).toContain('12');
    expect(tile('Visit rate')).toContain('50%');
  });

  it('RNT-SRC-004 shows a row per person and a team row in each table', async () => {
    const { el } = await render(two());
    const agent = el.querySelector('[data-kind="agent"]')!;
    expect(agent.querySelector('tbody')?.textContent).toContain('Ravi Deshmukh');
    expect(agent.querySelector('tfoot')?.textContent).toContain('40%');
  });

  it('RNT-SRC-004 picking a person narrows the cards to them', async () => {
    const { el, fixture, tile } = await render(two());
    const select = el.querySelector<HTMLSelectElement>('select[aria-label="Person"]')!;
    select.value = 'r3';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(tile('Properties sourced')).toContain('2');
    expect(tile('Visit rate')).toContain('100%');
  });

  it('RNT-SRC-003 Enter shows for a person the viewer may enter; not for one they may not', async () => {
    const { el } = await render();
    expect(el.querySelector('button.enter')?.textContent).toContain("Enter Ravi Deshmukh's Dec-26");
    const closed = await (async () => {
      TestBed.resetTestingModule();
      return render(
        fakeSourcing(undefined, [{ rosterId: 'r2', name: 'Ravi Deshmukh', mayEnter: false }]),
      );
    })();
    expect(closed.el.querySelector('button.enter')).toBeNull();
  });
});
