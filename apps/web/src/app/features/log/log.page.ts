/**
 * The Log tab (admins): records deleted in the last 30 days, with Restore (PLT-014), and every
 * change to the team's data, newest first, filtered by person, area and dates (PLT-013).
 */
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { pageData } from '../../core/page-data';
import { TeamContext } from '../../core/team-context';
import { AuditEntry, AuditFilter, DeletedRecord, LogRepository } from '../../data/log.repository';
import { PlatformRepository } from '../../data/platform.repository';
import { AREA_LABEL, actionText, areaLabel, changeLines } from './log-words';

const NO_FILTER: AuditFilter = { userId: null, tableName: null, from: null, to: null, page: 0 };

@Component({
  imports: [MatButtonModule],
  selector: 'ks-log',
  templateUrl: './log.page.html',
  styleUrl: './log.page.css',
})
export class LogPage {
  protected readonly ctx = inject(TeamContext);
  private readonly log = inject(LogRepository);
  private readonly platform = inject(PlatformRepository);
  private readonly snack = inject(MatSnackBar);

  protected readonly filter = signal<AuditFilter>(NO_FILTER);
  protected readonly areas = Object.entries(AREA_LABEL).map(([value, label]) => ({ value, label }));

  private readonly deletedData = pageData(
    () => this.ctx.teamId() ?? undefined,
    (teamId) => this.log.deleted(teamId),
  );
  private readonly logData = pageData(
    () => {
      const teamId = this.ctx.teamId();
      return teamId ? { teamId, filter: this.filter() } : undefined;
    },
    ({ teamId, filter }) => this.log.auditLog(teamId, filter),
  );
  private readonly membersData = pageData(
    () => this.ctx.teamId() ?? undefined,
    (teamId) => this.platform.members(teamId),
  );

  protected readonly error = computed(() => this.logData.error() ?? this.deletedData.error());
  protected readonly isLoading = this.logData.isLoading;
  protected readonly deleted = computed(() => this.deletedData.value() ?? []);
  protected readonly entries = computed(() => this.logData.value()?.entries ?? []);
  protected readonly hasMore = computed(() => this.logData.value()?.hasMore ?? false);
  /** People who can appear in the log, by login, for the person filter. */
  protected readonly people = computed(() => {
    const byUser = new Map<string, string>();
    for (const m of this.membersData.value() ?? []) if (m.userId) byUser.set(m.userId, m.name);
    return [...byUser].map(([userId, name]) => ({ userId, name }));
  });
  private readonly nameByUser = computed(
    () => new Map(this.people().map((p) => [p.userId, p.name])),
  );

  protected readonly actionText = actionText;
  protected readonly areaLabel = areaLabel;
  protected readonly changeLines = changeLines;

  protected who(entry: AuditEntry): string {
    return (entry.userId && this.nameByUser().get(entry.userId)) || entry.userLabel || 'System';
  }

  protected deletedBy(record: DeletedRecord): string {
    return (record.deletedBy && this.nameByUser().get(record.deletedBy)) || '';
  }

  protected setFilter(change: Partial<AuditFilter>): void {
    this.filter.update((current) => ({ ...current, ...change, page: change.page ?? 0 }));
  }

  protected clearFilter(): void {
    this.filter.set(NO_FILTER);
  }

  protected async restore(record: DeletedRecord): Promise<void> {
    const problem = await this.log.restore(record.tableName, record.id);
    this.snack.open(problem ?? `Restored: ${record.label}`, undefined, { duration: 3000 });
    if (!problem) {
      this.deletedData.reload();
      this.logData.reload();
    }
  }
}
