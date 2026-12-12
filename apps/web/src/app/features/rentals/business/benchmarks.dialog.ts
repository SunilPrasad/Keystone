import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Benchmarks, sntOfferFrom, visitedToOffered } from '@keystone/rules';
import { FunnelRepository } from '../../../data/funnel.repository';
import { MonthNamePipe } from '../../../shared/format';

export interface BenchmarksDialogData {
  teamId: string;
  current: Benchmarks;
  depthGate: number;
  /** Months it may apply from. */
  months: string[];
  from: string;
}

type Key =
  | 'postingsLeads'
  | 'leadProspect'
  | 'prospectVisited'
  | 'visitedOffered'
  | 'offerDeal'
  | 'bandLow'
  | 'bandHigh';

/** Benchmarks, edited as the business reads them and applied from a chosen month on (RNT-FUN-008). */
@Component({
  imports: [MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, MonthNamePipe],
  selector: 'ks-benchmarks-dialog',
  templateUrl: './benchmarks.dialog.html',
  styleUrl: './benchmarks.dialog.css',
})
export class BenchmarksDialog {
  protected readonly data = inject<BenchmarksDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<BenchmarksDialog>);
  private readonly funnel = inject(FunnelRepository);

  private readonly c = this.data.current;
  protected readonly fields: { key: Key; label: string; suffix: string }[] = [
    { key: 'postingsLeads', label: 'Postings → Leads', suffix: '×' },
    { key: 'leadProspect', label: 'Lead → Prospect', suffix: '%' },
    { key: 'prospectVisited', label: 'Prospect → Visited', suffix: '%' },
    { key: 'visitedOffered', label: 'Visited → Offered', suffix: '%' },
    { key: 'offerDeal', label: 'Offer → Deal', suffix: '%' },
    { key: 'bandLow', label: 'Depth band low', suffix: '' },
    { key: 'bandHigh', label: 'Depth band high', suffix: '' },
  ];
  protected readonly text = signal<Record<Key, string>>({
    postingsLeads: String(this.c.postingsLeads),
    leadProspect: pct(this.c.leadProspect),
    prospectVisited: pct(this.c.prospectVisited),
    visitedOffered: pct(visitedToOffered(this.c.sntOffer, this.data.depthGate)),
    offerDeal: pct(this.c.offerDeal),
    bandLow: String(this.c.bandLow),
    bandHigh: String(this.c.bandHigh),
  });
  protected readonly from = signal(this.data.from);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected set(key: Key, v: string): void {
    this.text.update((t) => ({ ...t, [key]: v }));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const n = (k: Key) => Number(this.text()[k].trim());
    const bad = this.fields.find((f) => !(n(f.key) > 0) || (f.suffix === '%' && n(f.key) > 100));
    if (bad) {
      this.error.set(`${bad.label}: ${bad.suffix === '%' ? '1–100%' : 'more than 0'}.`);
      return;
    }
    if (n('bandLow') >= n('bandHigh')) {
      this.error.set("The depth band's low end must be below its high end.");
      return;
    }
    const b: Benchmarks = {
      postingsLeads: n('postingsLeads'),
      leadProspect: n('leadProspect') / 100,
      prospectVisited: n('prospectVisited') / 100,
      sntOffer: sntOfferFrom(n('visitedOffered') / 100, this.data.depthGate),
      offerDeal: n('offerDeal') / 100,
      bandLow: n('bandLow'),
      bandHigh: n('bandHigh'),
    };
    this.busy.set(true);
    const problem = await this.funnel.saveBenchmarks(this.data.teamId, this.from(), b);
    this.busy.set(false);
    if (problem) this.error.set(problem);
    else this.ref.close(true);
  }
}

function pct(v: number): string {
  return String(Math.round(v * 1000) / 10);
}
