import { inject, Injectable } from '@angular/core';
import { Supabase } from './supabase';

/** Two-step sign-in for admins is OFF for now, at the owner's request (11-Dec-2026, D-039).
 *  Must match app.two_step_done() in the database. Turn back on before production (D-024). */
export const TWO_STEP_REQUIRED = false;

export interface NewAuthenticator {
  factorId: string;
  /** An SVG image (data URL) of the QR code to scan. */
  qrCode: string;
  /** The same key as text, for typing it in by hand. */
  secret: string;
}

/** The second sign-in step with an authenticator app (SEC-010, D-024). */
@Injectable({ providedIn: 'root' })
export class TwoStep {
  private readonly mfa = inject(Supabase).client.auth.mfa;

  /** The person's confirmed authenticator, if they have set one up. */
  async confirmedFactorId(): Promise<string | null> {
    const { data, error } = await this.mfa.listFactors();
    if (error) throw error;
    return data.totp.find((f) => f.status === 'verified')?.id ?? null;
  }

  /** Starts setting up an authenticator; any unfinished earlier attempt is removed first. */
  async start(): Promise<NewAuthenticator> {
    const { data: list, error: listError } = await this.mfa.listFactors();
    if (listError) throw listError;
    for (const f of list.all.filter((x) => x.status === 'unverified')) {
      await this.mfa.unenroll({ factorId: f.id });
    }
    const { data, error } = await this.mfa.enroll({
      factorType: 'totp',
      friendlyName: `Authenticator ${Date.now()}`,
    });
    if (error) throw error;
    return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
  }

  /** Checks a 6-digit code; on success the session has passed the second step. Returns an error or null. */
  async verify(factorId: string, code: string): Promise<string | null> {
    if (!/^\d{6}$/.test(code.trim())) return 'Type the 6-digit code from your authenticator app.';
    const { error } = await this.mfa.challengeAndVerify({ factorId, code: code.trim() });
    return error ? 'That code is not right, or it has expired. Try the current code.' : null;
  }
}
