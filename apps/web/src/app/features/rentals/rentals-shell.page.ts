import { Component, inject, OnInit } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TeamContext } from '../../core/team-context';
import { RentalsRepository } from '../../data/rentals.repository';
import { MonthNamePipe } from '../../shared/format';

/** The Rentals tabs and the month picker (RNT-OV-005, RNT-OV-006). */
@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatTabsModule, MatSelectModule, MatFormFieldModule, MonthNamePipe],
  selector: 'ks-rentals-shell',
  templateUrl: './rentals-shell.page.html',
  styleUrl: './rentals-shell.page.css',
})
export class RentalsShellPage implements OnInit {
  protected readonly ctx = inject(TeamContext);
  private readonly rentals = inject(RentalsRepository);

  async ngOnInit(): Promise<void> {
    const team = this.ctx.teamId();
    if (!team) return;
    // "Today" comes from the database, in the company's time zone (RNT-TGT-006).
    const s = await this.rentals.monthSummary(team, this.ctx.month()).catch(() => null);
    if (s) this.ctx.setToday(s.today.slice(0, 10));
  }
}
