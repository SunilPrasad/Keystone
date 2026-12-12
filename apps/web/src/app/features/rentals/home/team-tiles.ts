/**
 * The tiles under the till-date card on Rentals Home (RNT-TGT-006, RNT-TGT-007): the words and
 * the green/red tone of each. Every figure comes from @keystone/rules; this file only words them.
 */
import { budgetComparison, rupeesShort, stillNeeded, YearView, ZONE_LABEL } from '@keystone/rules';
import { MonthSummary } from '../../../data/rentals.repository';
import { monthLabel } from '../../../shared/format';

export interface TeamTile {
  label: string;
  value: string;
  detail: string;
  tone: 'pos' | 'neg' | '';
  /** The zone tile, coloured by the month's zone. */
  isZone?: boolean;
}

export interface TeamTilesInput {
  summary: MonthSummary;
  yearView: YearView;
  /** The year's months, for the finance budget comparison. */
  months: readonly MonthSummary[];
  /** Finance budget by month; null for those who may not see it. */
  budgetByMonth: ReadonlyMap<string, number> | null;
  runningMonth: string;
  /** The depth line for the zone tile ("depth 5.2× on target"), or empty. */
  depthText: string;
}

const tone = (isGood: boolean): 'pos' | 'neg' => (isGood ? 'pos' : 'neg');

export function teamTiles(input: TeamTilesInput): TeamTile[] {
  const { summary, yearView: year } = input;
  const money = rupeesShort;
  const monthName = monthLabel(summary.month);
  const needed = stillNeeded(summary.target, summary.brokerage, summary.planningNetPerDeal);
  const gapToPace = summary.brokerage - year.month.target;
  const percentOfTarget = summary.target
    ? `${Math.round((summary.brokerage / summary.target) * 100)}%`
    : '—';
  const workingDaysLeft = year.month.workingTotal - year.month.workingDone;
  const closedThrough = year.closed.through ? monthLabel(year.closed.through) : '—';

  const tiles: TeamTile[] = [
    {
      label: `${monthName} deal-done brokerage`,
      value: money(summary.brokerage),
      detail: `vs target ${money(summary.target)} · ${percentOfTarget}`,
      tone: summary.brokerage >= summary.target ? 'pos' : '',
    },
    {
      label: 'Pod zone',
      value: summary.zone ? ZONE_LABEL[summary.zone] : '—',
      detail: input.depthText,
      tone: '',
      isZone: true,
    },
    year.isRunning
      ? {
          label: 'MTD pace',
          value: money(gapToPace),
          detail: `${money(summary.target)} for the month · expected by working day ${year.month.workingDone} of ${year.month.workingTotal}`,
          tone: tone(gapToPace >= 0),
        }
      : {
          label: 'Month variance',
          value: money(gapToPace),
          detail: 'actual − target',
          tone: tone(gapToPace >= 0),
        },
    {
      label: 'Still needed this month',
      value: money(needed.amount),
      detail:
        `≈ ${needed.deals} deals at ${money(summary.planningNetPerDeal)}` +
        (year.isRunning ? ` · ${workingDaysLeft} working days left` : ''),
      tone: '',
    },
    {
      label: 'YTD vs target (closed months)',
      value: money(year.closed.brokerage - year.closed.target),
      detail: `${money(year.closed.brokerage)} of ${money(year.closed.target)} through ${closedThrough}`,
      tone: tone(year.closed.brokerage >= year.closed.target),
    },
    {
      label: 'Required run-rate',
      value: `${money(year.requiredRunRate)}/mo`,
      detail: `for ${year.remaining} months to reach FY ${money(year.fyTarget)} · current ${money(year.runRate)}/mo (avg of last ${year.runRateMonths} reported)`,
      tone: tone(year.requiredRunRate <= year.runRate),
    },
  ];

  if (!input.budgetByMonth) {
    tiles.push({
      label: 'FY landing at current run-rate',
      value: money(year.fyLanding),
      detail: `FY target ${money(year.fyTarget)} · ${money(year.fyLanding - year.fyTarget)} vs target`,
      tone: tone(year.fyLanding >= year.fyTarget),
    });
    return tiles;
  }

  const budget = budgetComparison(
    input.months,
    input.budgetByMonth,
    summary.month,
    input.runningMonth,
  );
  tiles.push(
    {
      label: 'vs finance budget',
      value: money(summary.brokerage - budget.monthBudget),
      detail: `${monthName} budget ${money(budget.monthBudget)} · YTD ${money(budget.closedBrokerage - budget.closedBudget)} vs ${money(budget.closedBudget)}`,
      tone: tone(summary.brokerage >= budget.monthBudget),
    },
    {
      label: 'FY landing at current run-rate',
      value: money(year.fyLanding),
      detail: `FY target ${money(year.fyTarget)} · FY budget ${money(budget.fyBudget)} → ${money(year.fyLanding - budget.fyBudget)}`,
      tone: tone(year.fyLanding >= budget.fyBudget),
    },
  );
  return tiles;
}
