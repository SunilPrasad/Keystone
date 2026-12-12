/**
 * The Inventory forms (RNT-INV-001, RNT-INV-006): add or change a vacancy, and add or change a
 * log entry. The database checks everything again.
 */
import { MatDialog } from '@angular/material/dialog';
import { ActivityKind } from '@keystone/rules';
import { Activity, InventoryRepository, Vacancy } from '../../../data/inventory.repository';
import { RosterRow } from '../../../data/rentals.repository';
import { FieldValue, FormField, openForm } from '../../../shared/form-dialog/form.dialog';
import { ACTIVITY_LABEL } from './inventory-rows';

const asText = (value: FieldValue) => (value === null ? '' : String(value));
const asDay = (value: FieldValue) => asText(value) || null;
const asNumber = (value: FieldValue) => (value === null ? null : Number(value));

export function openVacancyForm(
  dialog: MatDialog,
  inventory: InventoryRepository,
  teamId: string,
  vacancy: Vacancy | null,
  roster: readonly RosterRow[],
  today: string,
): Promise<boolean> {
  const empChoices = [
    { value: '', label: 'Nobody yet' },
    ...roster
      .filter((row) => !row.leftOn || row.leftOn >= today || row.id === vacancy?.empRosterId)
      .map((row) => ({ value: row.id, label: row.name })),
  ];
  const fields: FormField[] = [
    {
      key: 'ivNo',
      label: 'IV number (Zoho Desk)',
      kind: 'text',
      value: vacancy?.ivNo ?? null,
      required: true,
    },
    {
      key: 'property',
      label: 'Property',
      kind: 'text',
      value: vacancy?.property ?? null,
      required: true,
    },
    { key: 'landlord', label: 'Landlord', kind: 'text', value: vacancy?.landlord ?? null },
    {
      key: 'source',
      label: 'Source',
      kind: 'choice',
      value: vacancy?.source ?? 'MV',
      choices: [
        { value: 'MV', label: 'MV — an outgoing renter gave notice' },
        { value: 'IV', label: 'IV — a new property to rent' },
      ],
    },
    {
      key: 'notice',
      label: 'Notice from renter (MV)',
      kind: 'date',
      value: vacancy?.noticeFromRenter ?? null,
    },
    {
      key: 'vacantFrom',
      label: 'Vacant from',
      kind: 'date',
      value: vacancy?.vacantFrom ?? null,
      required: true,
      hint: 'Move-out, or the date it is available',
    },
    {
      key: 'presentableOn',
      label: 'Presentable on',
      kind: 'date',
      value: vacancy?.presentableOn ?? null,
    },
    { key: 'rentedOn', label: 'Rented on', kind: 'date', value: vacancy?.rentedOn ?? null },
    {
      key: 'rent',
      label: 'Expected rent a month',
      kind: 'money',
      value: vacancy?.expectedRent ?? null,
    },
    {
      key: 'emp',
      label: 'Emp',
      kind: 'choice',
      value: vacancy?.empRosterId ?? '',
      choices: empChoices,
    },
    { key: 'planText', label: 'Plan to rent out', kind: 'text', value: vacancy?.planText ?? null },
    { key: 'planOwner', label: 'Plan owner', kind: 'text', value: vacancy?.planOwner ?? null },
    { key: 'planNext', label: 'Next action', kind: 'date', value: vacancy?.planNextAction ?? null },
    {
      key: 'released',
      label: 'Released to outside agents',
      kind: 'toggle',
      value: vacancy?.released ?? false,
    },
  ];
  return openForm(dialog, {
    title: vacancy ? `Change ${vacancy.ivNo}` : 'Add a vacancy',
    fields,
    save: (values) => {
      const source = asText(values['source']) as 'MV' | 'IV';
      if (source === 'IV' && values['notice']) {
        return Promise.resolve('Only an MV vacancy (an outgoing renter) has a notice date.');
      }
      return inventory.saveVacancy(teamId, vacancy?.id ?? null, {
        ivNo: asText(values['ivNo']),
        property: asText(values['property']),
        landlord: asText(values['landlord']),
        source,
        noticeFromRenter: asDay(values['notice']),
        vacantFrom: asText(values['vacantFrom']),
        presentableOn: asDay(values['presentableOn']),
        rentedOn: asDay(values['rentedOn']),
        expectedRent: asNumber(values['rent']),
        released: !!values['released'],
        empRosterId: asText(values['emp']) || null,
        planText: asText(values['planText']),
        planOwner: asText(values['planOwner']),
        planNextAction: asDay(values['planNext']),
      });
    },
  });
}

/** "YYYY-MM-DDTHH:MM" in the device's time, for a date-and-time field. */
function localDateTime(ms: number): string {
  const date = new Date(ms);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

/** Logs what was done for a vacancy, or changes a log entry (RNT-INV-006). */
export function openActivityForm(
  dialog: MatDialog,
  inventory: InventoryRepository,
  teamId: string,
  vacancy: Vacancy,
  kind: ActivityKind,
  entry: Activity | null,
  portals: readonly string[],
): Promise<boolean> {
  const fields: FormField[] = [
    {
      key: 'when',
      label: 'When',
      kind: 'datetime',
      value: localDateTime(entry ? Date.parse(entry.occurredAt) : Date.now()),
      required: true,
    },
  ];
  if (kind === 'posting') {
    fields.push({
      key: 'portals',
      label: 'Posted on',
      kind: 'choices',
      value: entry?.portals ?? [],
      required: true,
      choices: portals.map((p) => ({ value: p, label: p })),
    });
  }
  if (kind === 'visit' || kind === 'offer') {
    fields.push({
      key: 'renter',
      label: "Renter's name",
      kind: 'text',
      value: entry?.renterName ?? null,
    });
  }
  if (kind === 'offer') {
    fields.push({
      key: 'rent',
      label: 'Offered rent a month',
      kind: 'money',
      value: entry?.offerRent ?? null,
    });
  }
  fields.push({
    key: 'summary',
    label: kind === 'posting' ? 'Note (optional)' : 'Summary',
    kind: 'text',
    value: entry?.summary ?? null,
    required: kind !== 'posting',
    hint: 'One line about the work done, not about people',
  });
  return openForm(dialog, {
    title: `${ACTIVITY_LABEL[kind]} — ${vacancy.ivNo}`,
    fields,
    save: (values) => {
      const when = Date.parse(asText(values['when']));
      if (Number.isNaN(when)) return Promise.resolve('When: pick a date and time.');
      if (when > Date.now() + 60_000) return Promise.resolve('An entry cannot be in the future.');
      return inventory.saveActivity(teamId, entry?.id ?? null, {
        vacancyId: vacancy.id,
        kind,
        occurredAt: new Date(when).toISOString(),
        summary: asText(values['summary']),
        portals: (values['portals'] as string[] | undefined) ?? [],
        renterName: asText(values['renter'] ?? null) || null,
        offerRent: asNumber(values['rent'] ?? null),
      });
    },
  });
}
