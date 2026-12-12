/**
 * The Incentives tab (SRS §3.9, RNT-INC-005): for the chosen month, each person the viewer may
 * see, with the plan, levels, measure, zone, incentive and depth. The register columns
 * (Booked, Payable, Paid) come with the register, which waits for the owner's decision.
 */
import { Component, computed, inject } from '@angular/core';
import { pageData } from '../../../core/page-data';
import { TeamContext } from '../../../core/team-context';
import { IncentiveRepository } from '../../../data/incentive.repository';
import { MonthNamePipe, RupeesPipe } from '../../../shared/format';
import { ZoneLabelComponent } from '../../../shared/ui/zone-label/zone-label.component';
import { incentiveRow } from './incentive-rows';

@Component({
  imports: [RupeesPipe, MonthNamePipe, ZoneLabelComponent],
  selector: 'ks-rentals-incentives',
  templateUrl: './incentives.page.html',
  styleUrl: './incentives.page.css',
})
export class IncentivesPage {
  protected readonly ctx = inject(TeamContext);
  private readonly incentives = inject(IncentiveRepository);

  private readonly data = pageData(
    () => {
      const teamId = this.ctx.teamId();
      return teamId ? { teamId, month: this.ctx.month() } : undefined;
    },
    ({ teamId, month }) => this.incentives.month(teamId, month),
  );
  protected readonly error = this.data.error;
  protected readonly isLoading = this.data.isLoading;
  protected readonly rows = computed(() => (this.data.value()?.people ?? []).map(incentiveRow));
  protected readonly total = computed(() =>
    this.rows().reduce((sum, row) => sum + row.incentive, 0),
  );
}
