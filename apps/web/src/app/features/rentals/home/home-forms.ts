/**
 * The two forms opened from Rentals Home: a closer's own day-end counts (RNT-FUN-010) and a
 * coordinator's monthly target x (CFG-005, D-017). Both use the shared counts form.
 */
import { MatDialog } from '@angular/material/dialog';
import { IncentivePerson, IncentiveRepository } from '../../../data/incentive.repository';
import { openCounts } from '../../../shared/counts-dialog/counts.dialog';
import { monthLabel } from '../../../shared/format';

/** Opens a closer's counts for the month; true when saved (old app ccForm). */
export function openCloserCounts(
  dialog: MatDialog,
  repository: IncentiveRepository,
  teamId: string,
  month: string,
  person: IncentivePerson,
): Promise<boolean> {
  const counts = person.counts;
  return openCounts(dialog, {
    title: `Counts — ${person.name} — ${monthLabel(month)}`,
    note:
      'Visits, offers and show & tells are the totals for the month so far; active offers and ' +
      'hot prospects are where things stand today. Numbers only: no property or client names.',
    fields: [
      {
        key: 'visited',
        label: 'Visits done (renters who visited, month so far)',
        value: counts?.visited ?? null,
      },
      { key: 'offers', label: 'Offers sent (month so far)', value: counts?.offers ?? null },
      { key: 'snt', label: 'Show & tells done (month so far)', value: counts?.snt ?? null },
      {
        key: 'activeOffers',
        label: 'Active offers right now',
        value: counts?.activeOffers ?? null,
      },
      {
        key: 'hotProspects',
        label: 'Hot prospects right now',
        value: counts?.hotProspects ?? null,
      },
    ],
    save: async (typed) => {
      if (typed['snt'] && !typed['visited']) return 'Show & tells need at least one visit.';
      return repository.saveCloserCounts(teamId, person.rosterId, month, {
        visited: typed['visited'],
        snt: typed['snt'],
        offers: typed['offers'],
        activeOffers: typed['activeOffers'],
        hotProspects: typed['hotProspects'],
      });
    },
  });
}

/** Opens a coordinator's target x from the month on (admins); true when saved. */
export function openTargetX(
  dialog: MatDialog,
  repository: IncentiveRepository,
  teamId: string,
  month: string,
  person: IncentivePerson,
): Promise<boolean> {
  return openCounts(dialog, {
    title: `Target x — ${person.name} — from ${monthLabel(month)}`,
    note:
      'Points for the month. It carries forward to later months until changed, and is prorated ' +
      'for a part month on the roster.',
    fields: [{ key: 'x', label: 'Monthly target x (points)', value: person.x }],
    save: async (typed) =>
      typed['x'] === null
        ? 'Type the target, for example 12.'
        : repository.saveCoordinatorTarget(teamId, person.rosterId, month, typed['x']),
  });
}
