import { describe, expect, it } from 'vitest';
import { buildInsightFacts, recurringAssets } from './aggregate';
import type { Handover } from '@/types/domain';

const h = (id: string, shiftName: string, over: Partial<Handover> = {}): Handover =>
  ({
    id, shiftName, assetName: 'Equipment A', incidents: [], unresolvedItems: [], actionsTaken: [],
    nextShiftInstructions: [], missingInformation: [], ...over,
  }) as unknown as Handover;

describe('buildInsightFacts', () => {
  it('counts handovers per asset across shifts deterministically', () => {
    const facts = buildInsightFacts(
      [
        h('1', 'Morning', { incidents: [{ description: 'stopped', asset: 'Equipment A', severity: 'unknown', evidence: '' }] }),
        h('2', 'Afternoon', { unresolvedItems: [{ description: 'Inspection of Equipment A pending', suggestedPriority: 'high', evidence: '' }] }),
        h('3', 'Night', { assetName: 'Conveyor 2' }),
      ],
      [],
      [],
    );
    const a = facts.assets.find((x) => x.asset === 'Equipment A');
    expect(a?.handoverIds).toEqual(['1', '2']);
    expect(a?.shiftNames).toEqual(['Morning', 'Afternoon']);
    expect(a?.incidentMentions).toBe(1);
    expect(recurringAssets(facts).map((x) => x.asset)).toEqual(['Equipment A']);
    expect(facts.handoverCount).toBe(3);
  });
  it('is case-insensitive when grouping asset names', () => {
    const facts = buildInsightFacts([h('1', 'Morning', { assetName: 'equipment a' }), h('2', 'Night', { assetName: 'Equipment A' })], [], []);
    expect(facts.assets).toHaveLength(1);
  });
});
