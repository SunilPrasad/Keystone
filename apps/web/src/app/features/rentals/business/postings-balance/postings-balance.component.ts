import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { postingsBalance, postingsRunway } from '@keystone/rules';
import { PostingsMonths } from '../../../../data/funnel.repository';
import { monthLabel, MonthNamePipe } from '../../../../shared/format';
import { StatTileComponent } from '../../../../shared/ui/stat-tile/stat-tile.component';

/** Months shown in the table: the latest year. */
const SHOWN = 12;

/** The team's postings balance (RNT-FUN-009, D-040): opening + added − used = closing, and how
 *  long the balance lasts at the plan's pace (D-021). */
@Component({
  imports: [MatButtonModule, StatTileComponent, MonthNamePipe],
  selector: 'ks-postings-balance',
  templateUrl: './postings-balance.component.html',
  styleUrl: './postings-balance.component.css',
})
export class PostingsBalanceComponent {
  readonly data = input.required<PostingsMonths>();
  /** The chosen month. */
  readonly month = input.required<string>();
  /** The month's planned postings (RNT-FUN-004); null or 0 = no plan. */
  readonly planned = input<number | null>(null);
  readonly canEdit = input(false);
  readonly edit = output<void>();

  protected readonly balance = computed(() => postingsBalance(this.data().months));
  protected readonly shown = computed(() => this.balance().slice(-SHOWN));
  protected readonly last = computed(() => this.balance().at(-1) ?? null);
  protected readonly runway = computed(() => postingsRunway(this.balance(), this.planned()));
  protected readonly notEntered = computed(() =>
    this.shown()
      .filter((m) => !m.usedEntered)
      .map((m) => monthLabel(m.month)),
  );
  /** Not started yet, or started after the chosen month. */
  protected readonly startsLater = computed(() => {
    const s = this.data().start;
    return s && s > this.month() ? monthLabel(s) : null;
  });

  protected months(n: number): string {
    return `${n} month${n === 1 ? '' : 's'}`;
  }
}
