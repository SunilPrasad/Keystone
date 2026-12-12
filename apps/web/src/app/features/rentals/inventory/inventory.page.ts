/**
 * The Inventory tab (RNT-INV-009): My / Team, the tiles, the Open and Rented lists, and one
 * vacancy's panel. Everyone in the team reads it and adds log entries; those who may enter
 * data add, change and delete vacancies (RNT-INV-008).
 */
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivityKind, inventoryTiles } from '@keystone/rules';
import { pageData } from '../../../core/page-data';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { Activity, InventoryRepository } from '../../../data/inventory.repository';
import { PlatformRepository } from '../../../data/platform.repository';
import { RentalsRepository } from '../../../data/rentals.repository';
import { confirmAction } from '../../../shared/confirm/confirm.dialog';
import { StatTileComponent } from '../../../shared/ui/stat-tile/stat-tile.component';
import { openActivityForm, openVacancyForm } from './inventory-forms';
import { openList, rentedList, VacancyView, vacancyViews } from './inventory-rows';
import { VacancyListComponent } from './vacancy-list/vacancy-list.component';
import { VacancyPanelComponent } from './vacancy-panel/vacancy-panel.component';

type Scope = 'my' | 'team';

@Component({
  imports: [MatButtonModule, StatTileComponent, VacancyListComponent, VacancyPanelComponent],
  selector: 'ks-rentals-inventory',
  templateUrl: './inventory.page.html',
  styleUrl: './inventory.page.css',
})
export class InventoryPage {
  protected readonly ctx = inject(TeamContext);
  private readonly session = inject(Session);
  private readonly inventory = inject(InventoryRepository);
  private readonly rentals = inject(RentalsRepository);
  private readonly platform = inject(PlatformRepository);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  /** An executive opens on My; everyone else on Team (RNT-INV-009). */
  private readonly isOnlyExecutive = computed(() => {
    const roles = this.ctx.roles();
    return roles.has('executive') && roles.size === 1;
  });
  private readonly chosenScope = signal<Scope | null>(null);
  protected readonly scope = computed(
    () => this.chosenScope() ?? (this.isOnlyExecutive() ? 'my' : 'team'),
  );
  protected readonly selectedId = signal<string | null>(null);
  protected readonly nowMs = signal(Date.now());

  private readonly data = pageData(
    () => {
      const teamId = this.ctx.teamId();
      const userId = this.session.me()?.userId;
      if (!teamId || !userId) return undefined;
      return { teamId, userId, month: this.ctx.runningMonth(), isAdmin: this.ctx.isAdmin() };
    },
    async ({ teamId, userId, month, isAdmin }) => {
      const [vacancies, activities, roster, settings, myRosterIds, members] = await Promise.all([
        this.inventory.vacancies(teamId),
        this.inventory.activities(teamId),
        this.rentals.roster(teamId),
        this.inventory.inventorySettings(teamId, month),
        this.inventory.myRosterIds(teamId, userId),
        isAdmin ? this.platform.members(teamId) : [],
      ]);
      this.nowMs.set(Date.now());
      return { vacancies, activities, roster, settings, myRosterIds, members };
    },
  );
  protected readonly error = this.data.error;
  protected readonly isLoading = this.data.isLoading;

  private readonly views = computed(() => {
    const loaded = this.data.value();
    if (!loaded) return [];
    const all = vacancyViews(
      loaded.vacancies,
      loaded.activities,
      loaded.roster,
      loaded.myRosterIds,
      { day: this.ctx.today(), ms: this.nowMs() },
      loaded.settings,
    );
    return this.scope() === 'my' ? all.filter((view) => view.isMine) : all;
  });
  protected readonly openRows = computed(() => openList(this.views()));
  protected readonly rentedRows = computed(() => rentedList(this.views()));
  protected readonly tiles = computed(() => inventoryTiles(this.views(), this.ctx.today()));
  protected readonly selected = computed(
    () => this.views().find((view) => view.vacancy.id === this.selectedId()) ?? null,
  );
  /** The band tiles' labels, from the team's band limits (CFG-008). */
  protected readonly bandRanges = computed(() => {
    const days = this.data.value()?.settings.bandDays;
    if (!days) return { green: '', yellow: '', red: '', black: '' };
    return {
      green: `0–${days.green}`,
      yellow: `${days.green + 1}–${days.yellow}`,
      red: `${days.yellow + 1}–${days.red}`,
      black: `${days.red + 1}+`,
    };
  });
  /** Who wrote each log entry, by login: everyone for admins, who may read the access list. */
  protected readonly names = computed(() => {
    const byUser = new Map<string, string>();
    for (const member of this.data.value()?.members ?? []) {
      if (member.userId) byUser.set(member.userId, member.name);
    }
    const me = this.session.me();
    if (me) byUser.set(me.userId, me.memberships[0]?.name ?? '');
    return byUser;
  });
  protected readonly canChangeEntry = (entry: Activity) =>
    this.ctx.isAdmin() || (this.ctx.canWrite() && entry.createdBy === this.session.me()?.userId);

  protected setScope(scope: Scope): void {
    this.chosenScope.set(scope);
  }

  protected pick(view: VacancyView): void {
    this.selectedId.set(view.vacancy.id === this.selectedId() ? null : view.vacancy.id);
  }

  protected async addVacancy(): Promise<void> {
    await this.openVacancy(null);
  }

  protected async changeVacancy(): Promise<void> {
    const view = this.selected();
    if (view) await this.openVacancy(view);
  }

  protected async deleteVacancy(): Promise<void> {
    const view = this.selected();
    if (!view) return;
    const sure = await confirmAction(this.dialog, {
      title: 'Delete this vacancy?',
      message: `${view.vacancy.ivNo} · ${view.vacancy.property} — it moves to the Deleted list, and an admin can bring it back.`,
      confirm: 'Delete',
    });
    if (!sure) return;
    const problem = await this.inventory.deleteVacancy(view.vacancy.id);
    this.done(problem ?? 'Vacancy deleted.', !problem);
    if (!problem) this.selectedId.set(null);
  }

  protected async log(kind: ActivityKind): Promise<void> {
    await this.openEntry(kind, null);
  }

  protected async changeEntry(entry: Activity): Promise<void> {
    await this.openEntry(entry.kind, entry);
  }

  protected async deleteEntry(entry: Activity): Promise<void> {
    const sure = await confirmAction(this.dialog, {
      title: 'Delete this log entry?',
      message: entry.summary || 'This entry',
      confirm: 'Delete',
    });
    if (!sure) return;
    const problem = await this.inventory.deleteActivity(entry.id);
    this.done(problem ?? 'Entry deleted.', !problem);
  }

  private async openVacancy(view: VacancyView | null): Promise<void> {
    const teamId = this.ctx.teamId();
    const loaded = this.data.value();
    if (!teamId || !loaded) return;
    const saved = await openVacancyForm(
      this.dialog,
      this.inventory,
      teamId,
      view?.vacancy ?? null,
      loaded.roster,
      this.ctx.today(),
    );
    if (saved) this.done(view ? 'Vacancy changed.' : 'Vacancy added.');
  }

  private async openEntry(kind: ActivityKind, entry: Activity | null): Promise<void> {
    const teamId = this.ctx.teamId();
    const view = this.selected();
    const loaded = this.data.value();
    if (!teamId || !view || !loaded) return;
    const saved = await openActivityForm(
      this.dialog,
      this.inventory,
      teamId,
      view.vacancy,
      kind,
      entry,
      loaded.settings.portals,
    );
    if (saved) this.done(entry ? 'Entry changed.' : 'Logged.');
  }

  private done(message: string, reload = true): void {
    this.snack.open(message, undefined, { duration: 3000 });
    if (reload) this.data.reload();
  }
}
