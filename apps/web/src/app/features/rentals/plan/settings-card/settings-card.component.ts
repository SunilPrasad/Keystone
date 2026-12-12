/** Plan › Team settings in force for the chosen month (CFG-003, CFG-004). Admins change them. */
import { Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { rupees, TeamSettings, WEEKDAY_NAMES } from '@keystone/rules';
import { monthLabel, MonthNamePipe } from '../../../../shared/format';

@Component({
  imports: [MatButtonModule, MonthNamePipe],
  selector: 'ks-plan-settings-card',
  templateUrl: './settings-card.component.html',
  styleUrl: './settings-card.component.css',
})
export class SettingsCardComponent {
  readonly settings = input.required<TeamSettings>();
  readonly chosenMonth = input.required<string>();
  readonly isAdmin = input(false);
  readonly edit = output<void>();

  protected readonly lines = computed(() => {
    const s = this.settings();
    const yesNo = (on: boolean) => (on ? 'Yes' : 'No');
    return [
      {
        label: 'Weekly off',
        value: s.weeklyOff.length ? s.weeklyOff.map((d) => WEEKDAY_NAMES[d]).join(', ') : 'None',
      },
      {
        label: 'Deal logging starts',
        value: s.dealLoggingStart ? monthLabel(s.dealLoggingStart) : 'Not set',
      },
      { label: 'Planning net per deal', value: rupees(s.planningNetPerDeal) },
      { label: 'Team Salary envelope', value: `${s.envelopePercent}% of brokerage` },
      { label: 'Managers and coordinators see all deals', value: yesNo(s.managerSeesAllDeals) },
      { label: 'Show team total salary to the Manager', value: yesNo(s.managerSeesSalaryTotals) },
      {
        label: 'Show individual salary details to the Manager',
        value: yesNo(s.managerSeesIndividualPay),
      },
    ];
  });
}
