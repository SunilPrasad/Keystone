/**
 * The Sourcing tab (RNT-SRC-004): month and span, a person, the cards, the four tables and the
 * trend; Enter opens a person's month for those who may enter it (RNT-SRC-003).
 */
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { monthsEnding, sourcingCards, sourcingTotals } from '@keystone/rules';
import { pageData } from '../../../core/page-data';
import { TeamContext } from '../../../core/team-context';
import { SourcingRepository } from '../../../data/sourcing.repository';
import { monthLabel, MonthNamePipe, percent } from '../../../shared/format';
import { StatTileComponent } from '../../../shared/ui/stat-tile/stat-tile.component';
import { openSourcingForm } from './sourcing-form';
import { SourcingTablesComponent } from './sourcing-tables/sourcing-tables.component';

const oneDecimal = (value: number | null) => (value === null ? '—' : value.toFixed(1));

@Component({
  imports: [MatButtonModule, MonthNamePipe, StatTileComponent, SourcingTablesComponent],
  selector: 'ks-rentals-sourcing',
  templateUrl: './sourcing.page.html',
  styleUrl: './sourcing.page.css',
})
export class SourcingPage {
  protected readonly ctx = inject(TeamContext);
  private readonly sourcing = inject(SourcingRepository);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  protected readonly span = signal<1 | 3>(1);
  /** The chosen person; null = everyone the viewer may see. */
  protected readonly chosenId = signal<string | null>(null);
  private readonly months = computed(() => monthsEnding(this.ctx.month(), this.span()));

  private readonly data = pageData(
    () => {
      const teamId = this.ctx.teamId();
      return teamId ? { teamId, months: this.months(), month: this.ctx.month() } : undefined;
    },
    async ({ teamId, months, month }) => {
      const [entries, people] = await Promise.all([
        this.sourcing.entries(teamId, months),
        this.sourcing.people(teamId, month),
      ]);
      return { entries, people };
    },
  );
  protected readonly error = this.data.error;
  protected readonly isLoading = this.data.isLoading;
  protected readonly people = computed(() => this.data.value()?.people ?? []);
  protected readonly names = computed(
    () => new Map(this.people().map((p) => [p.rosterId, p.name])),
  );
  /** Whose month Enter opens: the chosen person, or the only person the viewer has. */
  protected readonly enterFor = computed(() => {
    const people = this.people();
    const person =
      people.find((p) => p.rosterId === this.chosenId()) ??
      (people.length === 1 ? people[0] : null);
    return person?.mayEnter ? person : null;
  });

  protected readonly totals = computed(() =>
    sourcingTotals(this.data.value()?.entries ?? [], this.months(), this.chosenId()),
  );
  protected readonly cards = computed(() => sourcingCards(this.totals()));
  protected readonly trend = computed(() =>
    this.months().map((month) => {
      const cards = sourcingCards(
        sourcingTotals(this.data.value()?.entries ?? [], [month], this.chosenId()),
      );
      return { month, cards };
    }),
  );

  protected readonly percent = percent;
  protected readonly oneDecimal = oneDecimal;

  protected setSpan(value: string): void {
    this.span.set(value === '3' ? 3 : 1);
  }

  protected setPerson(value: string): void {
    this.chosenId.set(value || null);
  }

  protected async enter(): Promise<void> {
    const teamId = this.ctx.teamId();
    const person = this.enterFor();
    if (!teamId || !person) return;
    const month = this.ctx.month();
    const saved = await openSourcingForm(
      this.dialog,
      this.sourcing,
      teamId,
      person,
      month,
      this.data.value()?.entries ?? [],
    );
    if (saved) {
      this.snack.open(`Saved ${person.name}'s ${monthLabel(month)}.`, undefined, {
        duration: 3000,
      });
      this.data.reload();
    }
  }
}
