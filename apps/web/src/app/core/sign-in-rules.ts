// Sign-in rules from PLT-008 and ARC-006. Pure functions, so they are tested without Supabase.

/** 3–30 lower-case letters, digits and dots. */
export const USERNAME_PATTERN = /^[a-z0-9.]{3,30}$/;

/** What the person typed, as a username: no spaces around it, lower case. */
export function normaliseUsername(typed: string): string {
  return typed.trim().toLowerCase();
}

/** Supabase signs in by email, so a username signs in as an internal address (ARC-006). */
export function signInAddress(username: string): string {
  return `${username}@users.keystone.internal`;
}

/** Why a new password is not allowed, or null when it is fine (PLT-008). */
export function passwordProblem(password: string): string | null {
  if (password.length < 8 || password.length > 72) return 'Use 8 to 72 characters.';
  if (!/[0-9]/.test(password)) return 'Include at least one digit.';
  return null;
}

/** The claims inside a sign-in token (the middle part of the JWT). Empty if it cannot be read. */
export function tokenClaims(accessToken: string): Record<string, unknown> {
  try {
    const part = accessToken.split('.')[1] ?? '';
    const base64 = part
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(part.length / 4) * 4, '=');
    const json = new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
    const claims: unknown = JSON.parse(json);
    return claims && typeof claims === 'object' ? (claims as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
