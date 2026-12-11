import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Router } from '@angular/router';
import { Session } from '../../core/session';

@Component({
  imports: [MatCardModule, MatButtonModule],
  selector: 'ks-no-access',
  templateUrl: './no-access.page.html',
})
export class NoAccessPage {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/sign-in');
  }
}
