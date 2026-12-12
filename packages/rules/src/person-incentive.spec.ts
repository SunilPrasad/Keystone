import { describe, expect, it } from 'vitest';
import { COORDINATOR_PLAN, POD_PLAN } from './testing/plans';
import { CountPlan, RevenuePlan } from './incentive';
import { personIncentive, PersonIncentiveInput } from './person-incentive';

const input = (over: Partial<PersonIncentiveInput>): PersonIncentiveInput => ({
  kind: 'revenue',
  value: 0,
  share: 1,
  x: null,
  base: 25000,
  managers: 1,
  revenuePlan: POD_PLAN,
  countPlan: COORDINATOR_PLAN,
  ...over,
});

describe("one person's incentive (RNT-INC-001 to RNT-INC-003, SRS B-08)", () => {
  it('RNT-INC-002 an SE on ₹25,000 fixed at ₹1,75,000 earns ₹7,500 and is Good', () => {
    const result = personIncentive(input({ value: 175000 }));
    expect(result).toMatchObject({ hasFigure: true, incentive: 7500, zone: 'good' });
  });

  it('RNT-INC-002 two managers share the pod incentive equally', () => {
    const result = personIncentive(input({ kind: 'pod', base: 35000, value: 245000, managers: 2 }));
    expect(result.incentive).toBe(4250);
  });

  it('RNT-INC-003 a coordinator with 15 points on x = 15 earns ₹7,500', () => {
    const result = personIncentive(input({ kind: 'count', value: 15, x: 15 }));
    expect(result).toMatchObject({ hasFigure: true, measure: 'points', incentive: 7500 });
  });

  it('RNT-INC-001 says why there is no figure', () => {
    expect(personIncentive(input({ kind: 'none' }))).toMatchObject({ reason: 'no_plan' });
    expect(personIncentive(input({ value: null }))).toMatchObject({ reason: 'not_logged' });
    expect(personIncentive(input({ kind: 'count', value: 4, x: null }))).toMatchObject({
      reason: 'no_x',
    });
    expect(personIncentive(input({ base: 0 }))).toMatchObject({ reason: 'no_fixed' });
  });
});
