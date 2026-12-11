import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { pathFor, Session } from '../../core/session';

@Component({
  selector: 'ks-sign-in',
  template: `
    <form class="card" (submit)="submit($event)">
      <h1>Sign in</h1>
      <label>
        Username
        <input #u name="username" autocomplete="username" autocapitalize="none" spellcheck="false"
               [value]="username()" (input)="username.set(u.value)" required />
      </label>
      <label>
        Password
        <input #p name="password" type="password" autocomplete="current-password"
               [value]="password()" (input)="password.set(p.value)" required />
      </label>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
      <button type="submit" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
      <p class="hint">Sign in with Google comes later.</p>
    </form>
  `,
})
export class SignInPage {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly username = signal('');
  protected readonly password = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.busy.set(true);
    this.error.set(null);
    const error = await this.session.signIn(this.username(), this.password());
    this.busy.set(false);
    if (error) {
      this.error.set(error);
      this.password.set('');
      return;
    }
    await this.router.navigateByUrl(pathFor(this.session.state()));
  }
}
