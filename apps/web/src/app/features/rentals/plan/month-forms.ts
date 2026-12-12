/**
 * The month and team-settings forms opened from Plan (RNT-TGT-001, RNT-TGT-004, CFG-003, CFG-004,
 * PLT-012, PLT-015). The database checks everything again.
 */
import { MatDialog } from '@angular/material/dialog';
import { TeamSettings, Weekday, WEEKDAY_NAMES } from '@keystone/rules';
import { PlanMonth, PlanRepository } from '../../../data/plan.repository';
import { FieldValue, FormField, openForm } from '../../../shared/form-dialog/form.dialog';
import { monthLabel } from '../../../shared/format';

const asText = (value: FieldValue) => (value === null ? '' : String(value));
const asNumber = (value: FieldValue) => (value === null ? null : Number(value));

/** A month's target override, finance budget and (before deal logging) history. */
export function openMonthForm(
  dialog: MatDialog,
  plan: PlanRepository,
  teamId: string,
  month: PlanMonth,
  budget: number | null,
  isBeforeLogging: boolean,
): Promise<boolean> {
  const fields: FormField[] = [
    {
      key: 'override',
      label: 'Target override',
      kind: 'money',
      value: month.targetOverride,
      hint: 'Blank = the pod Target (multiple × Pod Pay)',
    },
    { key: 'budget', label: 'Finance budget', kind: 'money', value: budget },
  ];
  if (isBeforeLogging) {
    fields.push(
      {
        key: 'historyBrokerage',
        label: 'Brokerage (history)',
        kind: 'money',
        value: month.historyBrokerage,
      },
      {
        key: 'historyRented',
        label: 'Rented (history)',
        kind: 'count',
        value: month.historyRented,
      },
    );
  }
  return openForm(dialog, {
    title: `${monthLabel(month.month)} — target, budget${isBeforeLogging ? ' and history' : ''}`,
    note: isBeforeLogging
      ? 'Deals were not logged one by one this month, so its brokerage and rented count are typed here.'
      : undefined,
    fields,
    save: async (values) => {
      const problem = await plan.saveMonth(teamId, {
        month: month.month,
        targetOverride: asNumber(values['override']),
        historyBrokerage: isBeforeLogging
          ? asNumber(values['historyBrokerage'])
          : month.historyBrokerage,
        historyRented: isBeforeLogging ? asNumber(values['historyRented']) : month.historyRented,
      });
      if (problem) return problem;
      const newBudget = asNumber(values['budget']);
      return newBudget === null || newBudget === budget
        ? null
        : plan.saveBudget(teamId, month.month, newBudget);
    },
  });
}

/** The team settings from a month on (CFG-003, CFG-004, PLT-012). */
export function openTeamSettingsForm(
  dialog: MatDialog,
  plan: PlanRepository,
  teamId: string,
  fromMonth: string,
  current: TeamSettings,
): Promise<boolean> {
  const dayChoices = [
    { value: '', label: 'None' },
    ...WEEKDAY_NAMES.map((name, day) => ({ value: String(day), label: name })),
  ];
  return openForm(dialog, {
    title: `Team settings from ${monthLabel(fromMonth)}`,
    note: 'Saved from this month on; earlier months keep the settings they had.',
    fields: [
      {
        key: 'offDay1',
        label: 'Weekly off day',
        kind: 'choice',
        value: current.weeklyOff[0] !== undefined ? String(current.weeklyOff[0]) : '',
        choices: dayChoices,
      },
      {
        key: 'offDay2',
        label: 'Second weekly off day',
        kind: 'choice',
        value: current.weeklyOff[1] !== undefined ? String(current.weeklyOff[1]) : '',
        choices: dayChoices,
      },
      {
        key: 'loggingStart',
        label: 'Deal logging starts (YYYY-MM)',
        kind: 'text',
        value: current.dealLoggingStart?.slice(0, 7) ?? null,
        hint: 'Earlier months use the typed history',
      },
      {
        key: 'netPerDeal',
        label: 'Planning net per deal',
        kind: 'money',
        value: current.planningNetPerDeal,
        required: true,
      },
      {
        key: 'envelope',
        label: 'Team Salary envelope (% of brokerage)',
        kind: 'decimal',
        value: current.envelopePercent,
        required: true,
      },
      {
        key: 'allDeals',
        label: 'Managers and coordinators see all deals',
        kind: 'toggle',
        value: current.managerSeesAllDeals,
      },
      {
        key: 'totals',
        label: 'Show team total salary to the Manager',
        kind: 'toggle',
        value: current.managerSeesSalaryTotals,
      },
      {
        key: 'individual',
        label: 'Show individual salary details to the Manager',
        kind: 'toggle',
        value: current.managerSeesIndividualPay,
      },
    ],
    save: (values) => {
      const loggingStart = asText(values['loggingStart']);
      if (loggingStart && !/^\d{4}-(0[1-9]|1[0-2])$/.test(loggingStart)) {
        return Promise.resolve('Deal logging starts: a month like 2026-11.');
      }
      const envelope = Number(values['envelope']);
      if (envelope > 100) return Promise.resolve('The envelope is a percent from 0 to 100.');
      const offDays = [values['offDay1'], values['offDay2']]
        .map(asText)
        .filter((day) => day !== '')
        .map((day) => Number(day) as Weekday);
      return plan.saveTeamSettings(teamId, fromMonth, current, {
        weeklyOff: [...new Set(offDays)],
        dealLoggingStart: loggingStart ? `${loggingStart}-01` : null,
        planningNetPerDeal: Number(values['netPerDeal']),
        envelopePercent: envelope,
        managerSeesAllDeals: !!values['allDeals'],
        managerSeesSalaryTotals: !!values['totals'],
        managerSeesIndividualPay: !!values['individual'],
      });
    },
  });
}

/** The reason an admin gives for unlocking a month (PLT-015). */
export function openUnlockForm(
  dialog: MatDialog,
  save: (reason: string) => Promise<string | null>,
  month: string,
): Promise<boolean> {
  return openForm(dialog, {
    title: `Unlock ${monthLabel(month)}`,
    note: 'Unlocking lets that month be changed again. The reason is kept in the Log.',
    saveLabel: 'Unlock',
    fields: [{ key: 'reason', label: 'Reason', kind: 'text', value: null, required: true }],
    save: (values) => save(asText(values['reason'])),
  });
}
