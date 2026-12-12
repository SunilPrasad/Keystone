/**
 * The access-list form (PLT-003 to PLT-006, PLT-011): add a person to the team by email with a
 * role, or change their role row. The database checks rights and keeps one active admin.
 */
import { MatDialog } from '@angular/material/dialog';
import { Member, PlatformRepository } from '../../data/platform.repository';
import { Role } from '../../data/my-access.repository';
import { FieldValue, openForm } from '../../shared/form-dialog/form.dialog';

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  manager: 'Manager',
  coordinator: 'Coordinator',
  executive: 'Sales Executive',
};
const ROLE_CHOICES = (Object.keys(ROLE_LABEL) as Role[]).map((role) => ({
  value: role,
  label: ROLE_LABEL[role],
}));

const asText = (value: FieldValue) => (value === null ? '' : String(value));

export function openMemberForm(
  dialog: MatDialog,
  platform: PlatformRepository,
  teamId: string,
  member: Member | null,
): Promise<boolean> {
  return openForm(dialog, {
    title: member ? `Change ${member.name} (${ROLE_LABEL[member.role]})` : 'Add a person',
    note:
      'A person signs in with this email. Someone with two roles has one row for each. ' +
      'A Sales Executive never enters team data. A team always keeps one active admin.',
    fields: [
      {
        key: 'email',
        label: 'Email',
        kind: 'text',
        value: member?.email ?? null,
        required: true,
        readOnly: !!member,
      },
      { key: 'name', label: 'Name', kind: 'text', value: member?.name ?? null, required: true },
      {
        key: 'role',
        label: 'Role',
        kind: 'choice',
        value: member?.role ?? 'executive',
        choices: ROLE_CHOICES,
        readOnly: !!member,
      },
      {
        key: 'seesFrom',
        label: 'Sees from (YYYY-MM)',
        kind: 'text',
        value: member?.seesFrom?.slice(0, 7) ?? null,
        hint: 'Blank = every month',
      },
      {
        key: 'canWrite',
        label: 'Can enter team data',
        kind: 'toggle',
        value: member?.canWrite ?? false,
      },
      { key: 'active', label: 'Active', kind: 'toggle', value: member?.active ?? true },
    ],
    save: (values) => {
      const seesFrom = asText(values['seesFrom']);
      if (seesFrom && !/^\d{4}-(0[1-9]|1[0-2])$/.test(seesFrom)) {
        return Promise.resolve('Sees from: a month like 2026-11.');
      }
      const role = asText(values['role']) as Role;
      if (role === 'executive' && values['canWrite']) {
        return Promise.resolve('A Sales Executive never enters team data.');
      }
      return platform.saveMember(teamId, member?.id ?? null, {
        email: asText(values['email']),
        name: asText(values['name']),
        role,
        active: !!values['active'],
        canWrite: !!values['canWrite'],
        seesFrom: seesFrom ? `${seesFrom}-01` : null,
      });
    },
  });
}
