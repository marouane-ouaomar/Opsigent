import { addAsset, addTeam, setOwnTeam } from './org';
import { saveHandover } from './handovers';
import { createIncident, changeIncidentStatus } from './incidents';
import { createTask } from './tasks';
import type { Actor } from './activity';
import type { Extraction } from '@/schemas/extraction';

/**
 * Synthetic "Northstar Manufacturing" demo data. Written with the signed-in user's own session, so Firestore rules apply
 * exactly as in production. Seed handovers are flagged isSyntheticSeed and carry NO inference source (no AI produced them);
 * the cross-shift insight is generated live by Firebase AI Logic from these records.
 */
export const DEMO_NOTES = {
  morning:
    'Equipment A kept stopping on and off this morning — it stopped 3 times between 8 and 11. I replaced the inlet filter around 9:30 and it ran for about an hour, then stopped again. I asked maintenance to inspect it but nobody has given an ETA. Please watch the pressure gauge.',
  afternoon:
    'Equipment A stopped again at 15:10 and 17:40. The filter was already new. The maintenance inspection still has not happened. We ran at reduced rate to keep orders moving. Conveyor 2 belt is noisy but not urgent.',
  night:
    'Equipment A is still stopping intermittently. The technician has not arrived yet. We moved the remaining orders to Line B. The inspection request is still open, please chase it first thing.',
} as const;

export const DEMO_EXTRACTIONS = {
  morning: {
    summary: 'Equipment A stopped repeatedly in the morning; the inlet filter was replaced but it stopped again. Inspection requested, no ETA.',
    incidents: [{ description: 'Equipment A stopped 3 times between 8 and 11', asset: 'Equipment A', severity: 'unknown', evidence: 'it stopped 3 times between 8 and 11' }],
    actionsTaken: [{ description: 'Replaced the inlet filter around 9:30', evidence: 'I replaced the inlet filter around 9:30' }],
    unresolvedItems: [{ description: 'Maintenance inspection of Equipment A requested; no ETA given', suggestedPriority: 'unknown', evidence: 'I asked maintenance to inspect it but nobody has given an ETA' }],
    nextShiftInstructions: ['Watch the pressure gauge'],
    missingInformation: ['Cause of the stoppages', 'Expected time of maintenance inspection'],
  },
  afternoon: {
    summary: 'Equipment A stopped twice more despite the new filter. Inspection still has not happened. Running at reduced rate.',
    incidents: [
      { description: 'Equipment A stopped at 15:10 and 17:40', asset: 'Equipment A', severity: 'unknown', evidence: 'Equipment A stopped again at 15:10 and 17:40' },
      { description: 'Conveyor 2 belt is noisy (not urgent)', asset: 'Conveyor 2', severity: 'low', evidence: 'Conveyor 2 belt is noisy but not urgent' },
    ],
    actionsTaken: [{ description: 'Ran at reduced rate to keep orders moving', evidence: 'We ran at reduced rate to keep orders moving' }],
    unresolvedItems: [{ description: 'Maintenance inspection of Equipment A still has not happened', suggestedPriority: 'unknown', evidence: 'The maintenance inspection still has not happened' }],
    nextShiftInstructions: [],
    missingInformation: ['Who is responsible for the inspection'],
  },
  night: {
    summary: 'Equipment A is still intermittently stopping and the technician has not arrived. Remaining orders moved to Line B.',
    incidents: [{ description: 'Equipment A still stopping intermittently', asset: 'Equipment A', severity: 'unknown', evidence: 'Equipment A is still stopping intermittently' }],
    actionsTaken: [{ description: 'Moved the remaining orders to Line B', evidence: 'We moved the remaining orders to Line B' }],
    unresolvedItems: [{ description: 'Inspection request for Equipment A is still open; technician has not arrived', suggestedPriority: 'unknown', evidence: 'The technician has not arrived yet' }],
    nextShiftInstructions: ['Chase the inspection request first thing'],
    missingInformation: [],
  },
} satisfies Record<string, Extraction>;
const ex = DEMO_EXTRACTIONS;

export async function seedDemoWorkspace(orgId: string, actor: Actor, onStep: (m: string) => void): Promise<void> {
  onStep('Creating teams and equipment…');
  const [lineA, maint, wh] = await Promise.all([
    addTeam(orgId, actor.uid, 'Line A Production', 'Packaging line operators'),
    addTeam(orgId, actor.uid, 'Maintenance', 'Mechanical and electrical technicians'),
    addTeam(orgId, actor.uid, 'Warehouse & Logistics', 'Inbound, outbound and forklift operations'),
  ]);
  const [eqA, conv2] = await Promise.all([
    addAsset(orgId, actor.uid, 'Equipment A', 'Packaging Line 1', lineA),
    addAsset(orgId, actor.uid, 'Conveyor 2', 'Packaging Line 1', lineA),
    addAsset(orgId, actor.uid, 'Forklift 4', 'Warehouse', wh),
    addAsset(orgId, actor.uid, 'Compressor 3', 'Utilities', maint),
  ]);
  await setOwnTeam(orgId, actor.uid, lineA);

  onStep('Adding three consecutive shift handovers…');
  const day = new Date(); day.setDate(day.getDate() - 1);
  const at = (h: number) => { const d = new Date(day); d.setHours(h, 0, 0, 0); return d; };
  const base = { orgId, actor, teamId: lineA, teamName: 'Line A Production', assetId: eqA, assetName: 'Equipment A', aiAssisted: false, inferenceSource: null, promptVersion: null, editedAfterAi: false, syncedFromOffline: false, isSyntheticSeed: true };
  const ids = { morning: crypto.randomUUID(), afternoon: crypto.randomUUID(), night: crypto.randomUUID() };
  await Promise.all([
    saveHandover({ ...base, id: ids.morning, shiftId: 'morning', shiftName: 'Morning', rawNote: DEMO_NOTES.morning, extraction: ex.morning, occurredAt: at(14), authorNameOverride: 'Maya Chen (synthetic)' }),
    saveHandover({ ...base, id: ids.afternoon, shiftId: 'afternoon', shiftName: 'Afternoon', rawNote: DEMO_NOTES.afternoon, extraction: ex.afternoon, occurredAt: at(22), authorNameOverride: 'Luis Ortega (synthetic)' }),
    saveHandover({ ...base, id: ids.night, shiftId: 'night', shiftName: 'Night', rawNote: DEMO_NOTES.night, extraction: ex.night, occurredAt: new Date(at(22).getTime() + 8 * 3600_000), authorNameOverride: 'Priya Nair (synthetic)' }),
  ]);

  onStep('Adding open incidents and tasks…');
  const incId = await createIncident({ orgId, actor, title: 'Equipment A intermittent stoppage', description: 'Stops repeatedly across all three shifts. Filter replaced, inspection outstanding.', assetId: eqA, assetName: 'Equipment A', teamId: lineA, teamName: 'Line A Production', severity: 'high', safetyRelated: false, handoverId: ids.afternoon });
  const incId2 = await createIncident({ orgId, actor, title: 'Conveyor 2 belt noise', description: 'Belt is noisy; not affecting throughput.', assetId: conv2, assetName: 'Conveyor 2', teamId: lineA, teamName: 'Line A Production', severity: 'low', safetyRelated: false, handoverId: ids.afternoon });
  await changeIncidentStatus(orgId, { id: incId2, title: 'Conveyor 2 belt noise', status: 'reported' }, actor, 'under_review', 'Scheduled for next planned stop');
  await Promise.all([
    createTask({ orgId, actor, title: 'Inspect Equipment A (recurring stoppage)', description: 'Inspection requested in the morning shift and still outstanding.', teamId: maint, teamName: 'Maintenance', priority: 'high', dueDate: null, assigneeId: null, assigneeName: null, handoverId: ids.afternoon, incidentId: incId }),
    createTask({ orgId, actor, title: 'Check Conveyor 2 belt tension', description: '', teamId: maint, teamName: 'Maintenance', priority: 'low', dueDate: null, assigneeId: null, assigneeName: null, handoverId: ids.afternoon, incidentId: incId2 }),
  ]);
}
