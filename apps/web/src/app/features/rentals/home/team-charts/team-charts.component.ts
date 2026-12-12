import { Component, computed, input } from '@angular/core';
import { rupeesShort } from '@keystone/rules';
import { ChartConfiguration, TooltipItem } from 'chart.js';
import { MonthSummary } from '../../../../data/rentals.repository';
import { monthLabel } from '../../../../shared/format';
import { ChartComponent } from '../../../../shared/ui/chart/chart.component';

const NAVY = '#1f3a5f',
  BLUE = '#2a78d6',
  GREEN = '#2e7d32',
  RED = '#c62828',
  GREY = '#8a97a6',
  PURPLE = '#7b3fa0';
const RED_ZONE = 'rgba(198,40,40,0.13)';

/** Month by month and cumulative brokerage against the target line (old app drawHomeCharts).
 *  Threshold and Excellent lines appear only for those who may see the levels. */
@Component({
  imports: [ChartComponent],
  selector: 'ks-team-charts',
  templateUrl: './team-charts.component.html',
})
export class TeamChartsComponent {
  /** The twelve months of the financial year. */
  readonly months = input.required<MonthSummary[]>();
  readonly cumActual = input.required<(number | null)[]>();
  readonly cumTarget = input.required<number[]>();
  /** Months after this one have no brokerage yet. */
  readonly upTo = input.required<string>();
  readonly note = input('');

  protected readonly hasLevels = computed(() => this.months().some((m) => m.levels));

  protected readonly monthChart = computed<ChartConfiguration>(() => {
    const ms = this.months();
    const datasets: ChartConfiguration['data']['datasets'] = [
      {
        type: 'bar',
        label: 'Deal-done brokerage',
        data: ms.map((m) => (m.month.slice(0, 10) <= this.upTo() ? m.brokerage : null)),
        backgroundColor: BLUE,
        borderRadius: 4,
        barPercentage: 0.5,
        order: 2,
      },
      {
        type: 'line',
        label: 'Target',
        data: ms.map((m) => m.target),
        borderColor: GREEN,
        backgroundColor: GREEN,
        borderDash: [6, 4],
        pointRadius: 0,
        borderWidth: 2,
        order: 1,
      },
    ];
    if (this.hasLevels()) {
      datasets.push({
        type: 'line',
        label: 'Threshold',
        data: ms.map((m) => m.levels?.threshold ?? null),
        borderColor: RED,
        backgroundColor: RED_ZONE,
        fill: 'origin',
        borderDash: [3, 3],
        pointRadius: 0,
        borderWidth: 2,
        order: 1,
      });
    }
    return {
      type: 'bar',
      data: { labels: ms.map((m) => monthLabel(m.month)), datasets },
      options: options(),
    };
  });

  protected readonly cumChart = computed<ChartConfiguration>(() => {
    const ms = this.months();
    const cum = (xs: number[]) => {
      let c = 0;
      return xs.map((v) => (c += v));
    };
    const datasets: ChartConfiguration['data']['datasets'] = [
      {
        label: 'Actual (cumulative)',
        data: this.cumActual(),
        borderColor: NAVY,
        backgroundColor: NAVY,
        borderWidth: 2.5,
        pointRadius: 3,
        tension: 0.15,
      },
      {
        label: 'Target (cumulative)',
        data: this.cumTarget(),
        borderColor: GREY,
        backgroundColor: GREY,
        borderDash: [6, 4],
        borderWidth: 3,
        pointRadius: 0,
        pointHoverRadius: 4,
      },
    ];
    if (this.hasLevels()) {
      datasets.push(
        {
          label: 'Excellent (cumulative)',
          data: cum(ms.map((m) => m.levels?.excellent ?? 0)),
          borderColor: PURPLE,
          backgroundColor: PURPLE,
          borderDash: [10, 4],
          borderWidth: 1.5,
          pointRadius: 0,
          pointHoverRadius: 4,
        },
        {
          label: 'Threshold (cumulative)',
          data: cum(ms.map((m) => m.levels?.threshold ?? 0)),
          borderColor: RED,
          backgroundColor: RED_ZONE,
          fill: 'origin',
          borderDash: [3, 3],
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 4,
        },
      );
    }
    return {
      type: 'line',
      data: { labels: ms.map((m) => monthLabel(m.month)), datasets },
      options: options(),
    };
  });
}

function options(): ChartConfiguration['options'] {
  return {
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (c: TooltipItem<'bar' | 'line'>) =>
            ` ${c.dataset.label}: ${c.parsed.y == null ? '—' : rupeesShort(c.parsed.y)}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false } },
      y: {
        beginAtZero: true,
        grid: { color: '#eceff3' },
        ticks: { callback: (v) => rupeesShort(Number(v)) },
      },
    },
  };
}
