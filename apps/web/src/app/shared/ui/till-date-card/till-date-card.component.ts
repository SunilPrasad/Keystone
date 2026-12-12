import { Component, computed, input } from '@angular/core';
import { rupeesShort } from '@keystone/rules';

export interface TillDateFigures {
  month: {
    label: 'MTD' | 'Month';
    target: number;
    done: number;
    workingDone: number;
    workingTotal: number;
  };
  tillDate: {
    target: number;
    done: number;
    fromLabel: string;
    toLabel: string;
    prevLabel: string;
    runningToDate: boolean;
  };
}

interface Cell {
  title: string;
  big: string;
  sub: string;
  tone: '' | 'pos' | 'neg';
  small: boolean;
}

/** The till-date card (SRS §3.2 "Till-date card"; old app "tillCard"): month to date on top, year to date below.
 *  A red cell when behind, green when ahead. Amounts in rupees (short). */
@Component({
  selector: 'ks-till-date-card',
  templateUrl: './till-date-card.component.html',
  styleUrl: './till-date-card.component.css',
})
export class TillDateCardComponent {
  readonly figures = input.required<TillDateFigures>();
  /** What is counted, e.g. "deal-done brokerage". */
  readonly unit = input('deal-done brokerage');

  protected readonly cells = computed<Cell[]>(() => {
    const { month: m, tillDate: t } = this.figures();
    const unit = this.unit();
    const gap = (done: number, target: number) => done - target;
    const signed = (g: number) => (g < 0 ? '−' : g > 0 ? '+' : '') + rupeesShort(Math.abs(g));
    const pct = (d: number, tg: number) => (tg ? Math.round((d / tg) * 100) : null);
    const cur = m.label === 'MTD';
    const W = cur ? 'MTD' : 'Month';
    const ref = cur ? 'the pace' : 'the month target';
    const mg = gap(m.done, m.target);
    const tg = gap(t.done, t.target);
    const mp = pct(m.done, m.target);
    const tp = pct(t.done, t.target);
    return [
      {
        title: cur ? 'MTD target (pace)' : 'Month target',
        big: rupeesShort(m.target),
        small: false,
        tone: '',
        sub: cur
          ? `expected by working day ${m.workingDone} of ${m.workingTotal}`
          : "the month's full target",
      },
      {
        title: `${W} done`,
        big: rupeesShort(m.done),
        small: false,
        tone: '',
        sub: mp === null ? unit : `${mp}% of ${cur ? 'the pace target' : 'the month target'}`,
      },
      {
        title: `${W} pending`,
        big: signed(mg),
        small: false,
        tone: mg < 0 ? 'neg' : 'pos',
        sub:
          mg < 0
            ? `${rupeesShort(-mg)} ${unit} behind ${ref}`
            : mg > 0
              ? `${rupeesShort(mg)} ${unit} ahead of ${ref}`
              : `exactly on ${ref}`,
      },
      {
        title: 'YTD target',
        big: rupeesShort(t.target),
        small: true,
        tone: '',
        sub: `${unit}, ${t.runningToDate ? (t.fromLabel === t.toLabel ? `${t.toLabel} to date` : `${t.fromLabel} – ${t.prevLabel} in full + ${t.toLabel} to date`) : `${t.fromLabel} – ${t.toLabel}`}`,
      },
      {
        title: 'Done',
        big: rupeesShort(t.done),
        small: true,
        tone: '',
        sub: `${unit} so far${tp === null ? '' : ` · ${tp}% of the YTD target`}`,
      },
      {
        title: 'YTD pending',
        big: signed(tg),
        small: true,
        tone: tg < 0 ? 'neg' : 'pos',
        sub:
          tg < 0
            ? `${rupeesShort(-tg)} ${unit} behind the YTD target`
            : tg > 0
              ? `${rupeesShort(tg)} ${unit} ahead of the YTD target`
              : 'exactly on the YTD target',
      },
    ];
  });
}
