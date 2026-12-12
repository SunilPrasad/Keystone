/**
 * The Sourcing entry form (RNT-SRC-001): one person's month, the four kinds in one form, filled
 * with what is saved. Counts are whole numbers; hours take one decimal.
 */
import { MatDialog } from '@angular/material/dialog';
import {
  CLIENT_FIELDS,
  ClientCounts,
  parseHours,
  PROPERTY_FIELDS,
  PROPERTY_KINDS,
  PropertyCounts,
  SourcingEntry,
  SourcingKind,
} from '@keystone/rules';
import { SourcingRepository } from '../../../data/sourcing.repository';
import { FormField, openForm } from '../../../shared/form-dialog/form.dialog';
import { monthLabel } from '../../../shared/format';

export const KIND_LABEL: Record<SourcingKind, string> = {
  agent: 'Agent',
  direct: 'Direct',
  others: 'Others',
  client: 'Clients',
};

export const FIELD_LABEL: Record<keyof PropertyCounts | keyof ClientCounts, string> = {
  meetings: 'Meetings',
  propSourced: 'Properties sourced',
  visitedProps: 'Properties visited',
  clientVisits: 'Client visits',
  deals: 'Deals',
  clientsSourced: 'Clients sourced',
  clientsVisited: 'Clients visited',
  visitsPortfolio: 'Visits on portfolio',
  visitsDirect: 'Visits direct',
  dealClosed: 'Deals closed',
  hours: 'Hours',
};

const KINDS: SourcingKind[] = [...PROPERTY_KINDS, 'client'];

export function openSourcingForm(
  dialog: MatDialog,
  sourcing: SourcingRepository,
  teamId: string,
  person: { rosterId: string; name: string },
  month: string,
  saved: readonly SourcingEntry[],
): Promise<boolean> {
  const fields: FormField[] = KINDS.flatMap((kind) => {
    const current = saved.find(
      (e) => e.rosterId === person.rosterId && e.month === month && e.kind === kind,
    )?.counts;
    const kindFields = kind === 'client' ? CLIENT_FIELDS : PROPERTY_FIELDS;
    return kindFields.map((field, index): FormField => ({
      key: `${kind}.${field}`,
      label: FIELD_LABEL[field],
      kind: field === 'hours' ? 'text' : 'count',
      value: current?.[field] ?? null,
      group: index === 0 ? KIND_LABEL[kind] : undefined,
      hint: field === 'hours' ? 'One decimal, like 1.5' : undefined,
    }));
  });
  return openForm(dialog, {
    title: `Sourcing — ${person.name} — ${monthLabel(month)}`,
    note: 'Month till date. A blank box is 0.',
    fields,
    save: (values) => {
      const byKind = {} as Record<SourcingKind, Partial<PropertyCounts & ClientCounts>>;
      for (const kind of KINDS) {
        const counts: Partial<PropertyCounts & ClientCounts> = {};
        for (const field of kind === 'client' ? CLIENT_FIELDS : PROPERTY_FIELDS) {
          const value = values[`${kind}.${field}`];
          if (field === 'hours') {
            const hours = parseHours(value === null ? '' : String(value));
            if (hours === null) {
              return Promise.resolve(
                `${KIND_LABEL[kind]} hours: a number with one decimal, like 1.5.`,
              );
            }
            counts.hours = hours;
          } else {
            counts[field] = value === null ? 0 : Number(value);
          }
        }
        byKind[kind] = counts;
      }
      return sourcing.saveMonth(teamId, person.rosterId, month, byKind);
    },
  });
}
