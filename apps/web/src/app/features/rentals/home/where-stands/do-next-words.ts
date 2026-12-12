/** The words of the "Do next" line (spec 17, SRS §3.4 part 1; wording from the old app). */
import { DoNext, DoNextItem, rupees, rupeesShort } from '@keystone/rules';

const LEVEL = { first: 'your first ₹', target: 'Target', excellent: 'Excellent' } as const;

function instruction(item: DoNextItem, hot: number | null, active: number | null): string {
  switch (item.key) {
    case 'offers':
      return hot
        ? `Send ${item.gap} offers to get back on pace: you have ${hot} hot prospects to offer to`
        : `Send ${item.gap} offers to get back on pace`;
    case 'visits':
      return hot
        ? `Book visits for your ${hot} hot prospects: visits are ${item.gap} behind pace`
        : `Book ${item.gap} more visits: visits are ${item.gap} behind pace`;
    case 'hot':
      return `Add ${item.need} hot prospects: you have ${item.now}, target ${item.minimum}+`;
    case 'active':
      return `Move ${item.need} more deals to Offer / Token stage`;
    case 'deals':
      return active
        ? `Deals are ${item.gap} behind pace: push your ${active} active offers to token`
        : `Deals are ${item.gap} behind pace`;
    case 'depth':
      return `Show ${item.more} more properties per renter (depth ${Math.round(item.value * 10) / 10}×, target ${item.gate}×)`;
    case 'brokerage':
      return `${rupeesShort(item.step.gap)} more brokerage this month takes you to ${LEVEL[item.step.level]} (${rupees(item.step.amount)})`;
  }
}

function shortForm(item: DoNextItem): string {
  switch (item.key) {
    case 'offers':
      return `send ${item.gap} more offers`;
    case 'visits':
      return `visits ${item.gap} behind pace`;
    case 'hot':
      return `add ${item.need} hot prospects`;
    case 'active':
      return `${item.need} more active offers`;
    case 'deals':
      return `deals ${item.gap} behind pace`;
    case 'depth':
      return `show ${item.more} more properties per renter`;
    case 'brokerage':
      return `${rupeesShort(item.step.gap)} more to ${LEVEL[item.step.level]}`;
  }
}

/** The instruction and up to two more, or "On pace." */
export function doNextWords(
  result: DoNext,
  hot: number | null,
  active: number | null,
): { line: string; also: string } | null {
  if (!result.isShown) return null;
  const [first, ...rest] = result.items;
  if (!first) return { line: 'On pace.', also: '' };
  const also = rest.slice(0, 2).map(shortForm);
  return {
    line: instruction(first, hot, active),
    also: also.length ? `Also: ${also.join(' · ')}` : '',
  };
}
