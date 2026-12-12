import { Component, computed, input } from '@angular/core';
import { DepthGate, Step } from '@keystone/rules';
import { percent, rate } from '../../../../shared/format';
import { depthGateText } from '../../depth-words';

/** Each step's conversion against its benchmark, coloured, with the weakest step named and the
 *  depth gate (RNT-FUN-003, RNT-FUN-007). Agent-client counts never enter. */
@Component({
  selector: 'ks-conversion-grid',
  templateUrl: './conversion-grid.component.html',
  styleUrl: './conversion-grid.component.css',
})
export class ConversionGridComponent {
  readonly steps = input.required<Step[]>();
  readonly weakest = input<Step | null>(null);
  readonly depth = input<number | null>(null);
  readonly gate = input.required<DepthGate>();
  protected readonly gateText = computed(() => depthGateText(this.gate()));
  readonly depthGate = input.required<number>();
  readonly band = input.required<[number, number]>();

  protected readonly rows = computed(() =>
    this.steps().map((s) => ({
      ...s,
      actualText: rate(s.actual, s.times),
      benchText: rate(s.bench, s.times),
      ofBench: s.ratio == null ? '—' : percent(s.ratio),
      mark: s.tone === 'good' ? '✓' : s.tone === 'amber' ? '!' : s.tone === 'red' ? '×' : '',
    })),
  );
  protected readonly weakestText = computed(() => {
    const w = this.weakest();
    return w ? `${w.label}: ${rate(w.actual, w.times)} against ${rate(w.bench, w.times)}` : '';
  });
  protected readonly depthText = computed(() =>
    this.depth() == null ? '—' : this.depth()!.toFixed(1),
  );
}
