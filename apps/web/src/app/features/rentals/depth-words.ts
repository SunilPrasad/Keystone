/** The words of the display-depth gate (RNT-FUN-007): a warning only, never "no incentive" (D-020). */
import { DepthGate } from '@keystone/rules';

export function depthGateText(gate: DepthGate): string {
  return gate.isOpen
    ? 'depth gate open'
    : `depth below ${gate.gate} — warning only, incentive paid`;
}

/** "5.3× · depth gate open" */
export function depthWithGateText(depth: number, gate: DepthGate): string {
  return `${Math.round(depth * 10) / 10}× · ${depthGateText(gate)}`;
}
