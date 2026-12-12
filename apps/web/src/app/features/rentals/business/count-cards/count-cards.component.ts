import { Component, computed, input } from '@angular/core';
import { FunnelView, PlanStage, STAGE_LABEL } from '@keystone/rules';
import { CountPipe } from '../../../../shared/format';

interface Card {
  key: string;
  label: string;
  value: number | null;
  plan: number | null;
  gap: number | null;
  need: string;
  flagged: boolean;
  note: string;
}

/** The month's counts in two groups, Database and Deal funnel, each with plan and gap (RNT-FUN-011). */
@Component({
  imports: [CountPipe],
  selector: 'ks-count-cards',
  templateUrl: './count-cards.component.html',
  styleUrl: './count-cards.component.css',
})
export class CountCardsComponent {
  readonly view = input.required<FunnelView>();

  private card(key: PlanStage | 'scheduled'): Card {
    const t = this.view().team;
    const value = key === 'scheduled' ? t.scheduled : (t.counts[key] ?? null);
    const plan = key === 'scheduled' ? null : t.plan[key];
    const take = key === 'scheduled' ? null : t.takes?.find((n) => n.stage === key);
    return {
      key,
      label: STAGE_LABEL[key],
      value,
      plan,
      gap: plan == null || value == null ? null : value - plan,
      need:
        take && take.need > 0
          ? `${take.need} more${take.perDay == null ? '' : ` · ${take.perDay}/day`}`
          : '',
      flagged: key !== 'scheduled' && t.flagged.has(key),
      note:
        key === 'rented'
          ? `own deals · +${this.view().agr.rented} agent deals`
          : key === 'scheduled'
            ? 'counted, not planned'
            : '',
    };
  }

  protected readonly database = computed(() =>
    (['postings', 'leads', 'prospects', 'scheduled'] as const).map((k) => this.card(k)),
  );
  protected readonly dealFunnel = computed(() =>
    (['visited', 'snt', 'offers', 'rented'] as const).map((k) => this.card(k)),
  );
}
