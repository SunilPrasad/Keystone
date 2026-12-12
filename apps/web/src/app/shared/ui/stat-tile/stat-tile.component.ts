import { Component, input } from '@angular/core';

/** One figure with a heading and a line of detail (old app ".tile"). Used on every Home. */
@Component({
  selector: 'ks-stat-tile',
  templateUrl: './stat-tile.component.html',
  styleUrl: './stat-tile.component.css',
  host: {
    class: 'ks-stat-tile',
    '[class.pos]': "tone() === 'pos'",
    '[class.neg]': "tone() === 'neg'",
  },
})
export class StatTileComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly detail = input('');
  /** Green when ahead, red when behind; nothing otherwise. */
  readonly tone = input<'pos' | 'neg' | ''>('');
}
