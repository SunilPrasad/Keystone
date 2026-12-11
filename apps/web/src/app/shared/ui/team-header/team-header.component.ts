import { Component, input, output } from '@angular/core';

/** The navy page header (old app "header"): title, a role badge, a line of context, who is
 *  signed in, then the team's controls and tabs, which the team page passes in. */
@Component({
  selector: 'ks-team-header',
  templateUrl: './team-header.component.html',
  styleUrl: './team-header.component.css',
})
export class TeamHeaderComponent {
  readonly heading = input.required<string>();
  readonly badge = input('');
  /** Short facts shown under the title, separated by " · ". */
  readonly facts = input<string[]>([]);
  readonly person = input('');
  readonly signOut = output<void>();
}
