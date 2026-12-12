import { Component, computed, input, output } from '@angular/core';
import { CoordinatorView } from '@keystone/rules';
import { MatButtonModule } from '@angular/material/button';
import { CountPipe, percent, rate } from '../../../../shared/format';

/** One row per coordinator: own counts, deals credited, depth, weakest step and what it takes,
 *  plus the unassigned-deals flag (RNT-FUN-002, RNT-FUN-011). */
@Component({
  imports: [CountPipe, MatButtonModule],
  selector: 'ks-coordinator-table',
  templateUrl: './coordinator-table.component.html',
  styleUrl: './coordinator-table.component.css',
})
export class CoordinatorTableComponent {
  readonly coordinators = input.required<CoordinatorView[]>();
  readonly unassigned = input(0);
  /** Ids whose counts the signed-in person may enter. */
  readonly editable = input<ReadonlySet<string>>(new Set());
  readonly enter = output<string>();

  protected readonly rows = computed(() =>
    this.coordinators().map((c) => {
      const takes = (c.takes ?? []).filter(
        (n) => (n.stage === 'offers' || n.stage === 'visited') && n.need > 0,
      );
      return {
        ...c,
        shareText: c.active ? percent(c.share) : 'left',
        depthText: c.depth == null ? '—' : c.depth.toFixed(1),
        weakText: c.weakest ? `${c.weakest.label} ${rate(c.weakest.actual, c.weakest.times)}` : '—',
        takeText: takes
          .map(
            (n) =>
              `${n.need} ${n.stage === 'offers' ? 'offers' : 'visited'}${n.perDay == null ? '' : ` (${n.perDay}/day)`}`,
          )
          .join(' · '),
      };
    }),
  );
}
