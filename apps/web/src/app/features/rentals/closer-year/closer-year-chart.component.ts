import { Component, computed, input } from '@angular/core';
import { CloserMonthFigures, rupeesShort } from '@keystone/rules';
import { ChartConfiguration, TooltipItem } from 'chart.js';
import { monthLabel } from '../../../shared/format';
import { ChartComponent } from '../../../shared/ui/chart/chart.component';

/** The team chart's colours (home/team-charts), so a person's graph reads like the team's. */
const BROKERAGE = '#2a78d6';
const TARGET = '#2e7d32';

/** A closer's own brokerage by month against their target (spec 17, RNT-HOME-006; SRS §3.4
 *  part 3), drawn like the team's month-by-month chart. */
@Component({
  imports: [ChartComponent],
  selector: 'ks-closer-year-chart',
  templateUrl: './closer-year-chart.component.html',
})
export class CloserYearChartComponent {
  readonly months = input.required<readonly CloserMonthFigures[]>();
  /** Months after this one have no brokerage yet. */
  readonly runningMonth = input.required<string>();
  /** "Priya" or "your", for the heading. */
  readonly whose = input('your');

  protected readonly config = computed<ChartConfiguration>(() => {
    const months = this.months();
    return {
      type: 'bar',
      data: {
        labels: months.map((m) => monthLabel(m.month)),
        datasets: [
          {
            type: 'bar',
            label: 'Brokerage',
            data: months.map((m) => (m.month <= this.runningMonth() ? m.booked : null)),
            backgroundColor: BROKERAGE,
            borderRadius: 4,
            barPercentage: 0.5,
            order: 2,
          },
          {
            type: 'line',
            label: 'Target',
            data: months.map((m) => m.target || null),
            borderColor: TARGET,
            backgroundColor: TARGET,
            borderDash: [6, 4],
            pointRadius: 0,
            borderWidth: 2,
            order: 1,
          },
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (item: TooltipItem<'bar' | 'line'>) =>
                ` ${item.dataset.label}: ${item.parsed.y == null ? '—' : rupeesShort(item.parsed.y)}`,
            },
          },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            beginAtZero: true,
            grid: { color: '#eceff3' },
            ticks: { callback: (value) => rupeesShort(Number(value)) },
          },
        },
      },
    };
  });
}
