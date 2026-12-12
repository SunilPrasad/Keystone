/** One Inventory list, open or rented (RNT-INV-009), with the work done on each (RNT-INV-007). */
import { Component, input, output } from '@angular/core';
import { DayPipe } from '../../../../shared/format';
import { BAND_LABEL, sinceText, VacancyView } from '../inventory-rows';

@Component({
  imports: [DayPipe],
  selector: 'ks-vacancy-list',
  templateUrl: './vacancy-list.component.html',
  styleUrl: './vacancy-list.component.css',
})
export class VacancyListComponent {
  readonly rows = input.required<VacancyView[]>();
  readonly isRented = input(false);
  readonly nowMs = input.required<number>();
  readonly selectedId = input<string | null>(null);
  readonly empty = input('');
  readonly pick = output<VacancyView>();

  protected readonly bandLabel = BAND_LABEL;
  protected readonly sinceText = sinceText;
}
