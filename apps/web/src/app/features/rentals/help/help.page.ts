/**
 * The Help tab (SRS §3.14, RNT-OV-006: admins): pay terms, the target line, zones, the
 * coordinator view and own counts, and what to enter when. Figures come from the plans and
 * settings in force this month.
 */
import { Component, computed, inject } from '@angular/core';
import { rupees, WEEKDAY_NAMES } from '@keystone/rules';
import { pageData } from '../../../core/page-data';
import { TeamContext } from '../../../core/team-context';
import { IncentiveRepository } from '../../../data/incentive.repository';
import { PlanRepository } from '../../../data/plan.repository';
import { countPlanWords, revenuePlanWords } from './help-words';

@Component({
  selector: 'ks-rentals-help',
  templateUrl: './help.page.html',
  styleUrl: './help.page.css',
})
export class HelpPage {
  protected readonly ctx = inject(TeamContext);
  private readonly incentives = inject(IncentiveRepository);
  private readonly plan = inject(PlanRepository);

  private readonly data = pageData(
    () => {
      const teamId = this.ctx.teamId();
      return teamId ? { teamId, month: this.ctx.runningMonth() } : undefined;
    },
    async ({ teamId, month }) => {
      const [incentive, settings] = await Promise.all([
        this.incentives.month(teamId, month),
        this.plan.teamSettings(teamId, month),
      ]);
      return { people: incentive?.people ?? [], settings };
    },
  );
  protected readonly error = this.data.error;

  protected readonly payTerms = computed(() => {
    const people = this.data.value()?.people ?? [];
    const managerPlan = people.find((p) => p.seat === 'manager')?.revenuePlan;
    const executivePlan = people.find((p) => p.seat === 'executive')?.revenuePlan;
    const coordinatorPlan = people.find((p) => p.seat === 'coordinator')?.countPlan;
    return [
      managerPlan && {
        seat: 'Manager',
        words: revenuePlanWords(managerPlan, 'Pod Pay (the fixed pay of everyone in Pod Pay)'),
      },
      executivePlan && {
        seat: 'Sales Executive',
        words: revenuePlanWords(executivePlan, 'their own fixed pay'),
      },
      coordinatorPlan && { seat: 'Coordinator', words: countPlanWords(coordinatorPlan) },
    ].filter((term): term is { seat: string; words: string } => !!term);
  });

  protected readonly settingsLine = computed(() => {
    const settings = this.data.value()?.settings;
    if (!settings) return '';
    const off = settings.weeklyOff.map((day) => WEEKDAY_NAMES[day]).join(' and ') || 'no day';
    return (
      `Weekly off: ${off}. Pace counts working days only. A deal is planned at ` +
      `${rupees(settings.planningNetPerDeal)} net. Team Salary is kept within ` +
      `${settings.envelopePercent}% of brokerage.`
    );
  });
}
