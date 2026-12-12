/**
 * One vacancy's panel (RNT-INV-009): its clock (RNT-INV-003), plan and log (RNT-INV-006), with
 * the log buttons for everyone and Change / Delete for those who may (RNT-INV-008).
 */
import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivityKind } from '@keystone/rules';
import { Activity } from '../../../../data/inventory.repository';
import { DayPipe, RupeesPipe } from '../../../../shared/format';
import { ACTIVITY_LABEL, VacancyView } from '../inventory-rows';

export interface LogButton {
  kind: ActivityKind;
  label: string;
}

const LOG_BUTTONS: LogButton[] = [
  { kind: 'call_landlord', label: 'Log call' },
  { kind: 'email_landlord', label: 'Log email' },
  { kind: 'posting', label: 'Log posting' },
  { kind: 'visit', label: 'Log visit' },
  { kind: 'offer', label: 'Log offer' },
  { kind: 'note', label: 'Add note' },
];

@Component({
  imports: [MatButtonModule, DayPipe, RupeesPipe],
  selector: 'ks-vacancy-panel',
  templateUrl: './vacancy-panel.component.html',
  styleUrl: './vacancy-panel.component.css',
})
export class VacancyPanelComponent {
  readonly view = input.required<VacancyView>();
  readonly canChange = input(false);
  /** Whether this person may change or delete an entry (their own while they enter data; admins any). */
  readonly canChangeEntry = input.required<(entry: Activity) => boolean>();
  readonly names = input.required<ReadonlyMap<string, string>>();
  readonly log = output<ActivityKind>();
  readonly changeEntry = output<Activity>();
  readonly deleteEntry = output<Activity>();
  readonly change = output<void>();
  readonly remove = output<void>();
  readonly close = output<void>();

  protected readonly logButtons = LOG_BUTTONS;
  protected readonly activityLabel = ACTIVITY_LABEL;

  protected when(entry: Activity): string {
    return entry.occurredAt.slice(0, 16).replace('T', ' ');
  }
}
