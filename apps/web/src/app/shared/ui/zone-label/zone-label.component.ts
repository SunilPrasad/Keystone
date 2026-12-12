import { Component, computed, input } from '@angular/core';
import { Zone, ZONE_LABEL } from '@keystone/rules';

/** A zone name in its colour, as text or as a pill (old app ".zc-*" and ".zp"). */
@Component({
  selector: 'ks-zone-label',
  templateUrl: './zone-label.component.html',
  styleUrl: './zone-label.component.css',
  host: { '[attr.data-zone]': 'zone()', '[class.pill]': 'pill()' },
})
export class ZoneLabelComponent {
  readonly zone = input<Zone | null>(null);
  readonly pill = input(false);
  protected readonly text = computed(() => {
    const z = this.zone();
    return z ? ZONE_LABEL[z] : '—';
  });
}
