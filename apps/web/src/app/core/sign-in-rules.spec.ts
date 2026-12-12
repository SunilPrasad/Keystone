import {
  normaliseUsername,
  passwordProblem,
  signInAddress,
  tokenClaims,
  USERNAME_PATTERN,
} from './sign-in-rules';

describe('sign-in rules (PLT-008, ARC-006)', () => {
  it('PLT-008 accepts usernames of 3–30 lower-case letters, digits and dots', () => {
    expect(USERNAME_PATTERN.test('sunil')).toBe(true);
    expect(USERNAME_PATTERN.test('a.b.9')).toBe(true);
    expect(USERNAME_PATTERN.test('ab')).toBe(false);
    expect(USERNAME_PATTERN.test('Sunil')).toBe(false);
    expect(USERNAME_PATTERN.test('a b c')).toBe(false);
  });

  it('PLT-008 turns what was typed into a username', () => {
    expect(normaliseUsername('  Sunil.P ')).toBe('sunil.p');
  });

  it('PLT-008 signs a username in as its internal address', () => {
    expect(signInAddress('sunil')).toBe('sunil@users.keystone.internal');
  });

  it('PLT-008 refuses a password of 7 characters or with no digit', () => {
    expect(passwordProblem('abc1234')).toBe('Use 8 to 72 characters.');
    expect(passwordProblem('abcdefgh')).toBe('Include at least one digit.');
    expect(passwordProblem('x'.repeat(73) + '1')).toBe('Use 8 to 72 characters.');
    expect(passwordProblem('abcdefg1')).toBeNull();
  });

  it('PLT-009 reads the company from a token', () => {
    const payload = btoa(JSON.stringify({ sub: 'u1', tenant_id: 't1', aal: 'aal1' }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(tokenClaims(`h.${payload}.s`)).toEqual({ sub: 'u1', tenant_id: 't1', aal: 'aal1' });
    expect(tokenClaims('not a token')).toEqual({});
  });
});
