import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { pathFor, Session } from '../../core/session';

@Component({
  imports: [MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  selector: 'ks-sign-in',
  templateUrl: './sign-in.page.html',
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
