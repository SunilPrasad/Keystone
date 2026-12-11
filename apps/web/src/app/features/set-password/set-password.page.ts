import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { pathFor, Session } from '../../core/session';

/** A new or reset login must set its own password before anything else (PLT-008). */
@Component({
  imports: [MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  selector: 'ks-set-password',
  templateUrl: './set-password.page.html',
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
