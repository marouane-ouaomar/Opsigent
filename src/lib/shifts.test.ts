import { describe, expect, it } from 'vitest';
import { currentShift } from './shifts';
import type { Shift } from '@/types/domain';

const shifts = [
  { id: 'm', name: 'Morning', startHour: 6, endHour: 14 },
  { id: 'a', name: 'Afternoon', startHour: 14, endHour: 22 },
  { id: 'n', name: 'Night', startHour: 22, endHour: 6 },
] as Shift[];

describe('currentShift', () => {
  it('finds regular and overnight shifts', () => {
    expect(currentShift(shifts, new Date(2026, 0, 1, 9))?.id).toBe('m');
    expect(currentShift(shifts, new Date(2026, 0, 1, 14))?.id).toBe('a');
    expect(currentShift(shifts, new Date(2026, 0, 1, 23))?.id).toBe('n');
    expect(currentShift(shifts, new Date(2026, 0, 1, 3))?.id).toBe('n');
  });
});
