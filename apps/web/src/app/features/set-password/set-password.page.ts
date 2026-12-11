import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { pathFor, Session } from '../../core/session';

/** A new or reset login must set its own password before anything else (PLT-008). */
@Component({
  selector: 'ks-set-password',
  template: `
    <form class="card" (submit)="submit($event)">
      <h1>Set your password</h1>
      <p>Choose your own password before you continue. Use 8 to 72 characters, with at least one digit.</p>
      <label>
        New password
        <input #p name="new-password" type="password" autocomplete="new-password"
               [value]="password()" (input)="password.set(p.value)" required />
      </label>
      <label>
        Type it again
        <input #r name="repeat-password" type="password" autocomplete="new-password"
               [value]="repeated()" (input)="repeated.set(r.value)" required />
      </label>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
      <button type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Save password' }}</button>
      <button type="button" class="link" (click)="signOut()">Sign out</button>
    </form>
  `,
})
export class SetPasswordPage {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly password = signal('');
  protected readonly repeated = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.busy.set(true);
    this.error.set(null);
    const error = await this.session.setPassword(this.password(), this.repeated());
    this.busy.set(false);
    if (error) {
      this.error.set(error);
      return;
    }
    await this.router.navigateByUrl(pathFor(this.session.state()));
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/sign-in');
  }
}
