import { describe, expect, it, vi } from 'vitest';

vi.mock('./org', () => ({}));
vi.mock('./handovers', () => ({}));
vi.mock('./incidents', () => ({}));
vi.mock('./tasks', () => ({}));

import { DEMO_NOTES, DEMO_EXTRACTIONS } from './demoSeed';
import { verifyExtraction } from '@/schemas/extraction';

describe('demo scenario', () => {
  it('contains the three-shift Equipment A story', () => {
    expect(DEMO_NOTES.morning).toMatch(/replaced the inlet filter/);
    expect(DEMO_NOTES.afternoon).toMatch(/stopped again/);
    expect(DEMO_NOTES.night).toMatch(/technician has not arrived/);
  });
  it('has seed extractions whose evidence quotes all appear verbatim in their notes', () => {
    for (const k of ['morning', 'afternoon', 'night'] as const) {
      const flags = verifyExtraction(DEMO_NOTES[k], DEMO_EXTRACTIONS[k] as never);
      expect(flags, k).toEqual({ unverifiedEvidence: [], unverifiedAssets: [] });
    }
  });
});
