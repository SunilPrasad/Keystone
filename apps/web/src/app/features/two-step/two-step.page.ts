import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { pathFor, Session } from '../../core/session';
import { NewAuthenticator, TwoStep } from '../../core/two-step';

/** Admins confirm a code from an authenticator app at every sign-in (SEC-010, D-024).
 *  The first time, they set the app up by scanning a QR code. */
@Component({
  imports: [MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  selector: 'ks-two-step',
  templateUrl: './two-step.page.html',
})
export class TwoStepPage implements OnInit {
  private readonly session = inject(Session);
  private readonly twoStep = inject(TwoStep);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly mode = signal<'loading' | 'set-up' | 'confirm'>('loading');
  protected readonly setup = signal<NewAuthenticator | null>(null);
  protected readonly qr = signal<SafeUrl | null>(null);
  protected readonly code = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  private factorId: string | null = null;

  async ngOnInit(): Promise<void> {
    try {
      this.factorId = await this.twoStep.confirmedFactorId();
      if (this.factorId) {
        this.mode.set('confirm');
        return;
      }
      const setup = await this.twoStep.start();
      this.factorId = setup.factorId;
      this.setup.set(setup);
      // The QR code is an SVG made by Supabase for this person; shown as an image only.
      this.qr.set(this.sanitizer.bypassSecurityTrustUrl(setup.qrCode));
      this.mode.set('set-up');
    } catch (e) {
      this.error.set(
        `Two-step sign-in could not start: ${e instanceof Error ? e.message : String(e)}`,
      );
      this.mode.set('confirm');
    }
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.factorId) return;
    this.busy.set(true);
    this.error.set(null);
    const error = await this.twoStep.verify(this.factorId, this.code());
    if (error) {
      this.busy.set(false);
      this.error.set(error);
      this.code.set('');
      return;
    }
    await this.session.twoStepPassed();
    this.busy.set(false);
    await this.router.navigateByUrl(pathFor(this.session.state()));
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/sign-in');
  }
}
