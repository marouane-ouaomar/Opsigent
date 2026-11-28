import { describe, expect, it } from 'vitest';
import { ExtractionParseError, parseExtraction, verifyExtraction } from './extraction';
import { InsightParseError, parseInsightResponse } from './insight';

const note = 'Equipment A stopped twice. I replaced the filter and asked maintenance to inspect it. Technician not here yet.';

const good = JSON.stringify({
  summary: 'Equipment A stopped twice.',
  incidents: [{ description: 'Equipment A stopped', asset: 'Equipment A', severity: 'unknown', evidence: 'Equipment A stopped twice' }],
  actionsTaken: [{ description: 'Replaced filter', evidence: 'I replaced the filter' }],
  unresolvedItems: [{ description: 'Inspection pending', suggestedPriority: 'high', evidence: 'asked maintenance to inspect it' }],
  nextShiftInstructions: [],
  missingInformation: ['Equipment identifier'],
});

describe('parseExtraction', () => {
  it('accepts a valid response', () => {
    expect(parseExtraction(good).incidents).toHaveLength(1);
  });
  it('accepts fenced JSON', () => {
    expect(parseExtraction('```json\n' + good + '\n```').summary).toContain('Equipment A');
  });
  it('fills defaults for missing collections', () => {
    const ex = parseExtraction('{"summary":"x"}');
    expect(ex.unresolvedItems).toEqual([]);
  });
  it('rejects non-JSON', () => {
    expect(() => parseExtraction('not json')).toThrow(ExtractionParseError);
  });
  it('rejects invalid enum values', () => {
    const bad = JSON.stringify({ incidents: [{ description: 'x', severity: 'catastrophic' }] });
    expect(() => parseExtraction(bad)).toThrow(ExtractionParseError);
  });
});

describe('verifyExtraction', () => {
  it('passes quotes that appear in the note', () => {
    const flags = verifyExtraction(note, parseExtraction(good));
    expect(flags.unverifiedEvidence).toEqual([]);
    expect(flags.unverifiedAssets).toEqual([]);
  });
  it('flags invented evidence and assets', () => {
    const ex = parseExtraction(
      JSON.stringify({
        incidents: [{ description: 'Pump 7 failed', asset: 'Pump 7', severity: 'high', evidence: 'Pump 7 exploded' }],
        actionsTaken: [{ description: 'Restarted the line', evidence: '' }],
      }),
    );
    const flags = verifyExtraction(note, ex);
    expect(flags.unverifiedEvidence).toEqual(['incidents.0', 'actionsTaken.0']);
    expect(flags.unverifiedAssets).toEqual(['incidents.0.asset']);
  });
});

describe('parseInsightResponse', () => {
  const allowed = new Set(['h1', 'h2']);
  it('strips invented handover ids and drops insights with no real source', () => {
    const raw = JSON.stringify({
      executiveSummary: 's',
      insights: [
        { title: 'A', kind: 'recurring_equipment_issue', observedFacts: ['f'], sourceHandoverIds: ['h1', 'zzz'] },
        { title: 'B', kind: 'summary', observedFacts: ['f'], sourceHandoverIds: ['nope'] },
      ],
    });
    const r = parseInsightResponse(raw, allowed);
    expect(r.insights).toHaveLength(1);
    expect(r.insights[0]?.sourceHandoverIds).toEqual(['h1']);
    expect(r.titlesWithInventedIds).toEqual(['A', 'B']);
  });
  it('rejects garbage', () => {
    expect(() => parseInsightResponse('nope', allowed)).toThrow(InsightParseError);
  });
});
