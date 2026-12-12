/**
 * Plan › Roster: who is on the team in the chosen month, their pay seat and fixed pay
 * (RNT-OV-004). Admins add people, change rows and set a fixed pay change from the month.
 */
import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RosterRow } from '../../../../data/rentals.repository';
import { DayPipe, MonthNamePipe, RupeesPipe } from '../../../../shared/format';
import { SEAT_LABEL } from '../roster-forms';

export interface RosterCardRow {
  row: RosterRow;
  isOnTeam: boolean;
  /** Fixed pay in force in the chosen month and the month it started; null when hidden. */
  fixed: { amount: number; fromMonth: string } | null;
  memberName: string;
}

@Component({
  imports: [MatButtonModule, RupeesPipe, DayPipe, MonthNamePipe],
  selector: 'ks-plan-roster-card',
  templateUrl: './roster-card.component.html',
  styleUrl: './roster-card.component.css',
})
export class RosterCardComponent {
  readonly rows = input.required<RosterCardRow[]>();
  readonly chosenMonth = input.required<string>();
  readonly seesPay = input(false);
  readonly isAdmin = input(false);
  readonly add = output<void>();
  readonly change = output<RosterRow>();
  readonly changePay = output<RosterRow>();

  protected readonly seatLabel = SEAT_LABEL;
}
