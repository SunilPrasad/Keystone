import { PayrollMonth } from '../../../data/payroll.repository';
import { incentivePerson } from '../../../testing/fake-incentive';
import { payrollForAccounts, payrollSheet } from './payroll-rows';

const payroll = (over: Partial<PayrollMonth> = {}): PayrollMonth => ({
  month: '2026-12-01',
  fixedTotal: 87000,
  people: [
    {
      rosterId: 'm1',
      name: 'Asha',
      designation: 'ASM',
      seat: 'manager',
      inPodPay: true,
      fixed: 35000,
    },
    {
      rosterId: 'se1',
      name: 'Ravi',
      designation: '',
      seat: 'executive',
      inPodPay: true,
      fixed: 25000,
    },
    {
      rosterId: 'c1',
      name: 'Meera',
      designation: '',
      seat: 'coordinator',
      inPodPay: false,
      fixed: 27000,
    },
  ],
  ...over,
});

const everyone = [
  incentivePerson({ rosterId: 'm1', seat: 'manager', base: 50000, value: 350000 }),
  incentivePerson({ rosterId: 'se1', value: 175000 }),
  incentivePerson({ rosterId: 'c1', seat: 'coordinator', value: 15, x: 15 }),
];

describe('Payroll sheet (SRS §3.10, R-4.1.12, B-08)', () => {
  it('RNT-INC-008 R-4.1.12 Team Salary = fixed total + every incentive, with its share of brokerage', () => {
    const sheet = payrollSheet(payroll(), everyone, 350000, true);
    expect(sheet.lines.map((l) => l.incentive)).toEqual([10000, 7500, 7500]);
    expect(sheet.lines[1].total).toBe(32500);
    expect(sheet.teamSalary).toBe(87000 + 25000);
    expect(sheet.teamSalaryPercent).toBe(32);
  });

  it('RNT-INC-008 R-4.1.12 without every incentive or the totals, no Team Salary', () => {
    const managerView = payrollSheet(payroll(), everyone.slice(0, 2), 350000, true);
    expect(managerView.lines[2].incentive).toBeNull();
    expect(managerView.teamSalary).toBeNull();
    expect(
      payrollSheet(payroll({ fixedTotal: null }), everyone, 350000, true).teamSalary,
    ).toBeNull();
  });

  it('RNT-TGT-008 D-044 a manager never sees team-cost %, even with every figure', () => {
    const sheet = payrollSheet(payroll(), everyone, 350000, false);
    expect(sheet.teamSalary).toBe(112000);
    expect(sheet.teamSalaryPercent).toBeNull();
  });

  it('RNT-INC-008 Copy for Accounts gives one tab-separated line per person and the total', () => {
    const text = payrollForAccounts(payrollSheet(payroll(), everyone, 350000, true), 'Dec-26');
    expect(text.split('\n')).toContain('Ravi\tSales Executive\t25000\t7500\t32500');
    expect(text.split('\n').at(-1)).toBe('Team Salary\t\t87000\t25000\t112000');
  });
});
