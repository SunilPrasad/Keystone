/**
 * Payroll's sheet (SRS §3.10, R-4.1.12): each roster seat's fixed for its days and its
 * incentive (from incentiveRow, so the amount is the Incentives tab's, SRS B-08), and the
 * Team Salary line when the viewer can see every part of it.
 */
import { IncentivePerson } from '../../../data/incentive.repository';
import { PayrollMonth } from '../../../data/payroll.repository';
import { incentiveRow } from '../incentives/incentive-rows';

export interface PayrollLine {
  rosterId: string;
  name: string;
  designation: string;
  seat: string;
  fixed: number | null;
  /** Null when the viewer may not see this person's incentive. */
  incentive: number | null;
  /** Fixed + incentive, when both are known. */
  total: number | null;
}

export interface PayrollSheet {
  lines: PayrollLine[];
  fixedTotal: number | null;
  /** Incentives of the people shown. */
  incentiveTotal: number;
  /** Fixed + every incentive; null unless the viewer sees the totals and everyone's incentive. */
  teamSalary: number | null;
  /** Team Salary as a share of the month's brokerage, in percent. */
  teamSalaryPercent: number | null;
}

const SEAT: Record<string, string> = {
  manager: 'Manager',
  executive: 'Sales Executive',
  coordinator: 'Coordinator',
  none: 'Fixed pay only',
};

export function payrollSheet(
  payroll: PayrollMonth,
  people: readonly IncentivePerson[],
  brokerage: number,
  /** Team-cost % is for admins only (D-044). */
  isAdmin: boolean,
): PayrollSheet {
  const incentiveBy = new Map(people.map((p) => [p.rosterId, incentiveRow(p).incentive]));
  const lines = payroll.people.map((seat) => {
    const isPaySeat = seat.seat !== 'none';
    const incentive = isPaySeat ? (incentiveBy.get(seat.rosterId) ?? null) : 0;
    return {
      rosterId: seat.rosterId,
      name: seat.name,
      designation: seat.designation,
      seat: SEAT[seat.seat] ?? seat.seat,
      fixed: seat.fixed,
      incentive,
      total: seat.fixed !== null && incentive !== null ? seat.fixed + incentive : null,
    };
  });
  const incentiveTotal = lines.reduce((sum, line) => sum + (line.incentive ?? 0), 0);
  const seesEveryIncentive = lines.every((line) => line.incentive !== null);
  const teamSalary =
    payroll.fixedTotal !== null && seesEveryIncentive ? payroll.fixedTotal + incentiveTotal : null;
  return {
    lines,
    fixedTotal: payroll.fixedTotal,
    incentiveTotal,
    teamSalary,
    teamSalaryPercent:
      isAdmin && teamSalary !== null && brokerage > 0
        ? Math.round((teamSalary / brokerage) * 1000) / 10
        : null,
  };
}

/** Tab-separated text for Accounts: name, seat, fixed, incentive, total. */
export function payrollForAccounts(sheet: PayrollSheet, monthText: string): string {
  const cell = (value: number | null) => (value === null ? '' : String(value));
  const rows = sheet.lines.map((line) =>
    [line.name, line.seat, cell(line.fixed), cell(line.incentive), cell(line.total)].join('\t'),
  );
  const footer = [
    'Team Salary',
    '',
    cell(sheet.fixedTotal),
    String(sheet.incentiveTotal),
    cell(sheet.teamSalary),
  ];
  return [
    `Payroll ${monthText}`,
    'Name\tSeat\tFixed\tIncentive\tTotal',
    ...rows,
    footer.join('\t'),
  ].join('\n');
}
