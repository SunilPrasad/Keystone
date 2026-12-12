import { computed, inject, Injectable, signal } from '@angular/core';
import { financialYearMonths } from '@keystone/rules';
import { Role } from '../data/my-access.repository';
import { Session } from './session';

/** The team and month the person is looking at, and what they may do there (RNT-OV-005, RNT-OV-007). */
@Injectable({ providedIn: 'root' })
export class TeamContext {
  private readonly session = inject(Session);

  /** The first team in the first release; a team picker comes with a second team. */
  readonly teamId = computed(() => this.session.me()?.memberships[0]?.teamId ?? null);
  readonly teamName = computed(() => this.session.me()?.memberships[0]?.teamName ?? '');
  readonly roles = computed(
    () =>
      new Set<Role>(
        (this.session.me()?.memberships ?? [])
          .filter((m) => m.teamId === this.teamId())
          .map((m) => m.role),
      ),
  );

  /** Today in the company's time zone, from the database; until known, the device's date. */
  readonly today = signal(new Date().toISOString().slice(0, 10));
  readonly runningMonth = computed(() => `${this.today().slice(0, 7)}-01`);
  readonly month = signal<string>(`${new Date().toISOString().slice(0, 7)}-01`);

  readonly isAdmin = computed(() => this.roles().has('admin'));
  readonly canWrite = computed(() => {
    const me = this.session.me();
    return (
      this.isAdmin() ||
      !!me?.memberships.some(
        (m) =>
          m.teamId === this.teamId() &&
          m.canWrite &&
          (m.role === 'manager' || m.role === 'coordinator'),
      )
    );
  });
  readonly canSeePlan = computed(() => this.isAdmin() || this.roles().has('manager'));
  /** Payroll: admins and managers (RNT-OV-006). */
  readonly canSeePayroll = computed(() => this.isAdmin() || this.roles().has('manager'));
  readonly canSeeDeals = computed(
    () => this.isAdmin() || this.roles().has('manager') || this.roles().has('coordinator'),
  );

  /** Months offered by the month picker: this and last financial year up to the running month,
   *  from the person's "sees from" month (PLT-006). */
  readonly months = computed(() => {
    const fy = this.session.me()?.company?.fyStartMonth ?? 4;
    const run = this.runningMonth();
    const lastYear = `${Number(run.slice(0, 4)) - 1}${run.slice(4)}`;
    const all = [...financialYearMonths(lastYear, fy, run), ...financialYearMonths(run, fy, run)];
    const seesFrom = this.isAdmin()
      ? null
      : this.session.me()?.memberships.find((m) => m.teamId === this.teamId())?.seesFrom;
    return [...new Set(all)].filter((m) => !seesFrom || m >= seesFrom.slice(0, 8) + '01').reverse();
  });

  setToday(today: string): void {
    const wasRunning = this.month() === this.runningMonth();
    this.today.set(today);
    if (wasRunning) this.month.set(this.runningMonth());
  }
}
