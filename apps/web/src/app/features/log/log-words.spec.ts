import { auditEntry } from '../../testing/fake-platform';
import { actionText, areaLabel, changeLines } from './log-words';

describe('Log wording (PLT-013)', () => {
  it('PLT-013 names areas and fields in words, money in rupees', () => {
    expect(areaLabel('rentals_deals')).toBe('Deals');
    expect(changeLines(auditEntry())).toEqual(['Net: ₹20,000 → ₹25,000']);
  });

  it('PLT-013 shows yes/no and blanks plainly and hides bookkeeping fields', () => {
    const entry = auditEntry({
      tableName: 'rentals_roster',
      changes: { in_pod_pay: [true, false], left_on: [null, '2026-12-20'], tenant_id: ['a', 'b'] },
    });
    expect(changeLines(entry)).toEqual(['In Pod Pay: Yes → No', 'Left on: — → 2026-12-20']);
  });

  it('PLT-014 a deletion reads "Deleted" with no field lines for the deleted stamp', () => {
    const entry = auditEntry({
      action: 'soft_delete',
      changes: { deleted_at: [null, '2026-12-10'] },
    });
    expect(actionText(entry)).toBe('Deleted');
    expect(changeLines(entry)).toEqual([]);
  });

  it('PLT-013 an addition is one line, without its fields', () => {
    expect(changeLines(auditEntry({ action: 'insert', changes: { net: 1 } }))).toEqual([]);
  });

  it('RNT-OV-008 a renter name change says "changed" and shows neither name', () => {
    const entry = auditEntry({ changes: { renter: 'changed' } });
    expect(changeLines(entry)).toEqual(['Renter: changed']);
  });

  it('PLT-013 a changed closer or Emp reads "changed", not an id', () => {
    const entry = auditEntry({ changes: { closer_id: ['r1', 'r2'] } });
    expect(changeLines(entry)).toEqual(['Closer: changed']);
  });
});
