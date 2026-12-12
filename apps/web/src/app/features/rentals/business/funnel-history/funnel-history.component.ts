import { Component, computed, input } from '@angular/core';
import { ChartConfiguration } from 'chart.js';
import { CountPipe, monthLabel, MonthNamePipe } from '../../../../shared/format';
import { ChartComponent } from '../../../../shared/ui/chart/chart.component';
import { FunnelRow } from '../funnel-rows';

const BLUE = '#2a78d6',
  RED = '#c62828',
  GREY = '#8a97a6';

/** Depth by month with the operating band, and the counts by month (RNT-FUN-007, RNT-FUN-011). */
@Component({
  imports: [ChartComponent, CountPipe, MonthNamePipe],
  selector: 'ks-funnel-history',
  templateUrl: './funnel-history.component.html',
})
export class FunnelHistoryComponent {
  readonly rows = input.required<FunnelRow[]>();
  readonly chosen = input.required<string>();
  readonly depthGate = input.required<number>();
  readonly band = input.required<[number, number]>();

  protected readonly chart = computed<ChartConfiguration>(() => {
    const rs = this.rows();
    const flat = (v: number) => rs.map(() => v);
    return {
      type: 'line',
      data: {
        labels: rs.map((r) => monthLabel(r.month)),
        datasets: [
          {
            label: 'Depth',
            data: rs.map((r) => (r.depth == null ? null : Math.round(r.depth * 100) / 100)),
            borderColor: BLUE,
            backgroundColor: BLUE,
            borderWidth: 2,
            pointRadius: 4,
            spanGaps: true,
          },
          {
            label: `Gate ${this.depthGate()}`,
            data: flat(this.depthGate()),
            borderColor: RED,
            borderWidth: 1.5,
            borderDash: [4, 3],
            pointRadius: 0,
          },
          {
            label: 'Band',
            data: flat(this.band()[1]),
            borderColor: GREY,
            backgroundColor: 'rgba(138,151,166,0.12)',
            borderWidth: 1,
            pointRadius: 0,
            fill: '+1',
          },
          {
            label: 'Band low',
            data: flat(this.band()[0]),
            borderColor: GREY,
            borderWidth: 1,
            pointRadius: 0,
          },
        ],
      },
      options: {
        plugins: { legend: { display: false } },
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, suggestedMax: Math.max(7, this.band()[1] + 1) },
        },
      },
    };
  });
}
