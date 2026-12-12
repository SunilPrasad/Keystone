import { TestBed } from '@angular/core/testing';
import { Session } from '../../core/session';
import { TeamContext } from '../../core/team-context';
import { LogRepository } from '../../data/log.repository';
import { PlatformRepository } from '../../data/platform.repository';
import { auditEntry, fakeLog, fakePlatform } from '../../testing/fake-platform';
import { fakeSession, lhsAdmin } from '../../testing/fake-session';
import { LogPage } from './log.page';

describe('Log tab (PLT-013, PLT-014)', () => {
  async function render(log = fakeLog()) {
    TestBed.configureTestingModule({
      imports: [LogPage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', lhsAdmin()) },
        { provide: PlatformRepository, useValue: fakePlatform() },
        { provide: LogRepository, useValue: log },
      ],
    });
    TestBed.inject(TeamContext).setToday('2026-12-10');
    const fixture = TestBed.createComponent(LogPage);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, log, fixture };
  }

  it('PLT-013 shows who changed what, with the change in words', async () => {
    const { el } = await render();
    const row = el.querySelector('[data-entry="1"]')?.textContent ?? '';
    expect(row).toContain('Sunil Prasad');
    expect(row).toContain('Deals');
    expect(row).toContain('Changed 2BHK Wakad – Flat 101');
    expect(row).toContain('Net: ₹20,000 → ₹25,000');
  });

  it('PLT-015 shows the reason given for an unlock', async () => {
    const log = fakeLog({
      entries: [
        auditEntry({
          action: 'unlock',
          tableName: 'month_locks',
          rowLabel: 'Nov-2026',
          reason: 'Late deal',
          changes: {},
        }),
      ],
    });
    const { el } = await render(log);
    expect(el.querySelector('[data-entry="1"]')?.textContent).toContain(
      'Unlocked Nov-2026 — Late deal',
    );
  });

  it('PLT-013 filters by area', async () => {
    const { el, log, fixture } = await render();
    const area = el.querySelector<HTMLSelectElement>('select[aria-label="Area"]')!;
    area.value = 'rentals_roster';
    area.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(log.auditLog).toHaveBeenLastCalledWith(
      'team1',
      expect.objectContaining({ tableName: 'rentals_roster', page: 0 }),
    );
  });

  it('PLT-014 lists deleted records and restores one', async () => {
    const log = fakeLog({
      deleted: [
        {
          tableName: 'rentals_deals',
          id: 'd9',
          label: 'Old flat',
          deletedAt: '2026-12-09T10:00:00Z',
          deletedBy: 'u1',
        },
      ],
    });
    const { el, fixture } = await render(log);
    const row = el.querySelector('[data-deleted="d9"]');
    expect(row?.textContent).toContain('Old flat');
    expect(row?.textContent).toContain('Sunil Prasad');
    row?.querySelector('button')?.click();
    await fixture.whenStable();
    expect(log.restore).toHaveBeenCalledWith('rentals_deals', 'd9');
  });
});
