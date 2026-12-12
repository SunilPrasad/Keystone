import { describe, expect, it } from 'vitest';
import { Weekday } from './calendar';
import { changedTeamSettings, DEFAULT_TEAM_SETTINGS } from './team-settings';

describe('team settings (CFG-003, CFG-004)', () => {
  it('CFG-004 the defaults are LHS Rentals values', () => {
    expect(DEFAULT_TEAM_SETTINGS).toMatchObject({
      weeklyOff: [2],
      planningNetPerDeal: 20000,
      envelopePercent: 40,
      managerSeesAllDeals: true,
      managerSeesSalaryTotals: true,
      managerSeesIndividualPay: false,
    });
  });

  it('PLT-012 only the settings that changed are saved', () => {
    const after = { ...DEFAULT_TEAM_SETTINGS, envelopePercent: 35, weeklyOff: [2, 0] as Weekday[] };
    expect(changedTeamSettings(DEFAULT_TEAM_SETTINGS, after)).toEqual([
      'weeklyOff',
      'envelopePercent',
    ]);
    expect(changedTeamSettings(DEFAULT_TEAM_SETTINGS, { ...DEFAULT_TEAM_SETTINGS })).toEqual([]);
  });
});
