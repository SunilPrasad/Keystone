import { Component, computed, input, linkedSignal } from '@angular/core';
import { MonthNamePipe } from '../../../../shared/format';
import { FunnelRow, ROW_STAGES } from '../funnel-rows';

/** Two months side by side (RNT-FUN-011; old app renderCmp). */
@Component({
  imports: [MonthNamePipe],
  selector: 'ks-month-compare',
  templateUrl: './month-compare.component.html',
})
export class MonthCompareComponent {
  readonly rows = input.required<FunnelRow[]>();
  /** The month chosen in the header; compared with the month before by default. */
  readonly chosen = input.required<string>();

  protected readonly a = linkedSignal(() => this.chosen());
  protected readonly b = linkedSignal(() => {
    const ms = this.rows().map((r) => r.month);
    const i = ms.indexOf(this.chosen());
    return i > 0 ? ms[i - 1] : (ms[0] ?? this.chosen());
  });

  protected readonly lines = computed(() => {
    const ra = this.rows().find((r) => r.month === this.a());
    const rb = this.rows().find((r) => r.month === this.b());
    const lines = ROW_STAGES.map((s) => ({
      label: s.label,
      a: ra?.[s.key] as number | null,
      b: rb?.[s.key] as number | null,
    }));
    lines.push({ label: 'Depth', a: ra?.depth ?? null, b: rb?.depth ?? null });
    return lines.map((l) => ({
      ...l,
      aText: fmt(l.a, l.label === 'Depth'),
      bText: fmt(l.b, l.label === 'Depth'),
      change: l.a == null || l.b == null ? null : l.a - l.b,
      changeText: l.a == null || l.b == null ? '—' : sign(l.a - l.b, l.label === 'Depth'),
    }));
  });
}

function fmt(v: number | null, depth: boolean): string {
  return v == null ? '—' : depth ? v.toFixed(1) : String(v);
}
function sign(v: number, depth: boolean): string {
  const t = depth ? Math.abs(v).toFixed(1) : String(Math.abs(v));
  return v > 0 ? `+${t}` : v < 0 ? `−${t}` : '0';
}
