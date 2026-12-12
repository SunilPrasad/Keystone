/**
 * The roster forms opened from Plan (RNT-OV-004, D-030, CFG-010): add or change a person, and a
 * fixed pay change from the 1st of a month. The database checks everything again.
 */
import { MatDialog } from '@angular/material/dialog';
import { DEFAULT_QUICK_ADD_FIXED, rupees } from '@keystone/rules';
import { PlanRepository } from '../../../data/plan.repository';
import { Member } from '../../../data/platform.repository';
import { RosterRow, Seat } from '../../../data/rentals.repository';
import { FieldValue, FormField, openForm } from '../../../shared/form-dialog/form.dialog';
import { monthLabel } from '../../../shared/format';

export const SEAT_LABEL: Record<Seat, string> = {
  manager: 'Manager',
  executive: 'Sales Executive',
  coordinator: 'Coordinator',
  none: 'None (fixed pay only)',
};
const SEAT_CHOICES = (Object.keys(SEAT_LABEL) as Seat[]).map((seat) => ({
  value: seat,
  label: SEAT_LABEL[seat],
}));

const asText = (value: FieldValue) => (value === null ? '' : String(value));
const asNumber = (value: FieldValue) => (value === null ? null : Number(value));

/** Add a person (with their first fixed pay) or change a roster row (admins). */
export function openRosterForm(
  dialog: MatDialog,
  plan: PlanRepository,
  teamId: string,
  row: RosterRow | null,
  members: Member[],
  today: string,
): Promise<boolean> {
  const linkChoices = [
    { value: '', label: 'Not linked' },
    ...members.map((m) => ({ value: m.id, label: `${m.name} (${m.role})` })),
  ];
  const fields: FormField[] = [
    { key: 'name', label: 'Name', kind: 'text', value: row?.name ?? null, required: true },
    {
      key: 'designation',
      label: 'Designation',
      kind: 'text',
      value: row?.designation ?? null,
      hint: 'A label only, for example ASM or Sales Manager',
    },
    {
      key: 'seat',
      label: 'Pay seat',
      kind: 'choice',
      value: row?.seat ?? 'executive',
      choices: SEAT_CHOICES,
    },
    {
      key: 'joinedOn',
      label: 'Joined on',
      kind: 'date',
      value: row?.joinedOn ?? today,
      required: true,
    },
    { key: 'leftOn', label: 'Left on', kind: 'date', value: row?.leftOn ?? null },
    {
      key: 'memberId',
      label: 'Login',
      kind: 'choice',
      value: row?.memberId ?? '',
      choices: linkChoices,
    },
  ];
  if (!row) {
    fields.push({
      key: 'fixed',
      label: 'Fixed pay a month',
      kind: 'money',
      value: null,
      hint:
        `Blank = ${rupees(DEFAULT_QUICK_ADD_FIXED.manager)} for a Manager, ` +
        `${rupees(DEFAULT_QUICK_ADD_FIXED.executive)} for a Sales Executive, ` +
        `${rupees(DEFAULT_QUICK_ADD_FIXED.coordinator)} for a Coordinator`,
    });
  }
  fields.push(
    { key: 'inPodPay', label: 'In Pod Pay', kind: 'toggle', value: row?.inPodPay ?? true },
    { key: 'canClose', label: 'Can close deals', kind: 'toggle', value: row?.canClose ?? false },
  );
  return openForm(dialog, {
    title: row ? `Change ${row.name}` : 'Add a person to the roster',
    note:
      'A pay seat or Pod Pay change starts on the 1st of a month: give this row a leaving date ' +
      'and add a new row from the 1st. Only a Manager or a Sales Executive can be in Pod Pay.',
    fields,
    save: (values) => {
      const seat = values['seat'] as Seat;
      const fixed = row ? null : (asNumber(values['fixed']) ?? DEFAULT_QUICK_ADD_FIXED[seat]);
      return plan.saveRosterRow(
        teamId,
        row?.id ?? null,
        {
          name: asText(values['name']),
          designation: asText(values['designation']),
          seat,
          joinedOn: asText(values['joinedOn']),
          leftOn: asText(values['leftOn']) || null,
          inPodPay: !!values['inPodPay'] && (seat === 'manager' || seat === 'executive'),
          canClose: !!values['canClose'],
          memberId: asText(values['memberId']) || null,
        },
        fixed,
      );
    },
  });
}

/** A fixed pay change from the 1st of a month (RNT-OV-004, D-030). */
export function openPayForm(
  dialog: MatDialog,
  plan: PlanRepository,
  teamId: string,
  row: RosterRow,
  fromMonth: string,
): Promise<boolean> {
  const current = row.pay.find((p) => p.fromMonth <= fromMonth);
  return openForm(dialog, {
    title: `Fixed pay — ${row.name} — from ${monthLabel(fromMonth)}`,
    note: 'The new pay applies from the 1st of this month; earlier months keep the pay they had.',
    fields: [
      {
        key: 'fixed',
        label: 'Fixed pay a month',
        kind: 'money',
        value: current?.fixed ?? null,
        required: true,
      },
    ],
    save: (values) => plan.savePay(teamId, row.id, fromMonth, Number(values['fixed'])),
  });
}
