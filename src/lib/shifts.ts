import type { Shift } from '@/types/domain';

/** The shift whose hour window contains `date` (handles overnight windows like 22→6). */
export function currentShift(shifts: Shift[], date = new Date()): Shift | null {
  const h = date.getHours();
  return shifts.find((s) => (s.startHour < s.endHour ? h >= s.startHour && h < s.endHour : h >= s.startHour || h < s.endHour)) ?? null;
}
export const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
