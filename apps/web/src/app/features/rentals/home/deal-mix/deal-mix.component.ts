import { Component, computed, input } from '@angular/core';
import { Deal } from '../../../../data/rentals.repository';
import { RupeesShortPipe } from '../../../../shared/format';

/** The month's deals by type: how many and their net brokerage (old app "Deal mix this month"). */
@Component({
  imports: [RupeesShortPipe],
  selector: 'ks-deal-mix',
  templateUrl: './deal-mix.component.html',
})
export class DealMixComponent {
  readonly deals = input.required<Deal[]>();
  protected readonly rows = computed(() => {
    const by = new Map<string, { type: string; count: number; net: number }>();
    for (const d of this.deals()) {
      const r = by.get(d.dealType) ?? { type: d.dealType, count: 0, net: 0 };
      r.count++;
      r.net += d.net;
      by.set(d.dealType, r);
    }
    const total = this.deals().reduce((t, d) => t + d.net, 0);
    return [...by.values()]
      .sort((a, b) => b.net - a.net)
      .map((r) => ({ ...r, share: total ? Math.round((r.net / total) * 100) : 0 }));
  });
  protected readonly total = computed(() => ({
    count: this.deals().length,
    net: this.deals().reduce((t, d) => t + d.net, 0),
  }));
}
