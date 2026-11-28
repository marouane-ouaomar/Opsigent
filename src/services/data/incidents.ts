import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, where, writeBatch, type QueryConstraint } from 'firebase/firestore';
import { db } from '@/firebase/firestore';
import { orgCol, orgDoc, toIncident, toIncidentHistory } from './convert';
import { addActivity, type Actor } from './activity';
import type { Incident, IncidentHistory, IncidentStatus, Severity } from '@/types/domain';

export interface IncidentFilters { status?: IncidentStatus; teamId?: string; openOnly?: boolean }
const historyCol = (orgId: string, id: string) => collection(db, 'organizations', orgId, 'incidents', id, 'history');

export function subscribeIncidents(orgId: string, f: IncidentFilters, n: number, cb: (rows: Incident[]) => void, onError: (e: Error) => void) {
  const c: QueryConstraint[] = [];
  if (f.status) c.push(where('status', '==', f.status));
  if (f.teamId) c.push(where('teamId', '==', f.teamId));
  c.push(orderBy('createdAt', 'desc'), limit(n));
  return onSnapshot(query(orgCol(orgId, 'incidents'), ...c), (s) => {
    const rows = s.docs.map(toIncident);
    cb(f.openOnly ? rows.filter((i) => i.status !== 'resolved') : rows);
  }, onError);
}
export function subscribeIncident(orgId: string, id: string, cb: (i: Incident | null) => void, onError: (e: Error) => void) {
  return onSnapshot(orgDoc(orgId, 'incidents', id), (s) => cb(s.exists() ? toIncident(s) : null), onError);
}
export function subscribeIncidentHistory(orgId: string, id: string, cb: (rows: IncidentHistory[]) => void, onError: (e: Error) => void) {
  return onSnapshot(query(historyCol(orgId, id), orderBy('createdAt', 'asc'), limit(100)), (s) => cb(s.docs.map(toIncidentHistory)), onError);
}

export interface NewIncident {
  orgId: string; actor: Actor; title: string; description: string; assetId: string | null; assetName: string | null;
  teamId: string; teamName: string; severity: Severity; safetyRelated: boolean; handoverId?: string | null;
}

/** Severity is whatever the REPORTER confirmed — never AI-assigned. */
export async function createIncident(i: NewIncident): Promise<string> {
  const ref = doc(orgCol(i.orgId, 'incidents'));
  const batch = writeBatch(db);
  batch.set(ref, {
    organizationId: i.orgId, title: i.title, description: i.description, assetId: i.assetId, assetName: i.assetName, teamId: i.teamId, teamName: i.teamName,
    reporterId: i.actor.uid, reporterName: i.actor.name, severity: i.severity, safetyRelated: i.safetyRelated, status: 'reported',
    assigneeId: null, assigneeName: null, handoverId: i.handoverId ?? null, resolvedAt: null,
    createdBy: i.actor.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  batch.set(doc(historyCol(i.orgId, ref.id)), { from: null, to: 'reported', note: 'Incident reported', actorId: i.actor.uid, actorName: i.actor.name, createdAt: serverTimestamp() });
  addActivity(batch, i.orgId, i.actor, { type: 'incident.reported', entityType: 'incident', entityId: ref.id, summary: `${i.actor.name} reported incident “${i.title}”${i.safetyRelated ? ' (flagged safety-related)' : ''}` });
  await batch.commit();
  return ref.id;
}

/** Status change + immutable history entry + activity entry commit atomically. */
export async function changeIncidentStatus(orgId: string, inc: Pick<Incident, 'id' | 'title' | 'status'>, actor: Actor, to: IncidentStatus, note: string) {
  const batch = writeBatch(db);
  batch.update(orgDoc(orgId, 'incidents', inc.id), { status: to, updatedAt: serverTimestamp(), resolvedAt: to === 'resolved' ? serverTimestamp() : null });
  batch.set(doc(historyCol(orgId, inc.id)), { from: inc.status, to, note, actorId: actor.uid, actorName: actor.name, createdAt: serverTimestamp() });
  addActivity(batch, orgId, actor, { type: 'incident.status', entityType: 'incident', entityId: inc.id, summary: `${actor.name} moved “${inc.title}” to ${to.replace('_', ' ')}` });
  await batch.commit();
}

export async function assignIncident(orgId: string, inc: Pick<Incident, 'id' | 'title'>, actor: Actor, assignee: { id: string; name: string } | null) {
  const batch = writeBatch(db);
  batch.update(orgDoc(orgId, 'incidents', inc.id), { assigneeId: assignee?.id ?? null, assigneeName: assignee?.name ?? null, updatedAt: serverTimestamp() });
  addActivity(batch, orgId, actor, { type: 'incident.assigned', entityType: 'incident', entityId: inc.id, summary: assignee ? `${actor.name} assigned “${inc.title}” to ${assignee.name}` : `${actor.name} unassigned “${inc.title}”` });
  await batch.commit();
}
