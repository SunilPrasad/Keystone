/**
 * Loads a financial year of everyone's incentive figures the viewer may see, and the deals they
 * may read in each started month (spec 17, RNT-HOME-006, RNT-HOME-007). The database decides
 * whose figures come back; this only gathers the months.
 */
import { financialYearMonths } from '@keystone/rules';
import { IncentiveRepository } from '../../../data/incentive.repository';
import { RentalsRepository } from '../../../data/rentals.repository';
import { LoadedMonth } from './closer-figures';

export async function loadCloserYear(
  incentives: IncentiveRepository,
  rentals: RentalsRepository,
  teamId: string,
  month: string,
  runningMonth: string,
  fyStartMonth: number,
): Promise<LoadedMonth[]> {
  const months = financialYearMonths(month, fyStartMonth, '9999-12-01');
  return Promise.all(
    months.map(async (m) => {
      const isStarted = m <= runningMonth;
      const [incentive, deals] = await Promise.all([
        incentives.month(teamId, m),
        isStarted ? rentals.deals(teamId, m).then((d) => d.month) : null,
      ]);
      return { month: m, incentive, deals };
    }),
  );
}
