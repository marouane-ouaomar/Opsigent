import {
  collection, doc, getCountFromServer, getDoc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, startAfter, where, writeBatch, Timestamp,
  type QueryConstraint, type QueryDocumentSnapshot, type DocumentData,
} from 'firebase/firestore';
import { db } from '@/firebase/firestore';
import { orgCol, orgDoc, toHandover, toHandoverUpdate } from './convert';
import { addActivity, type Actor } from './activity';
import type { Handover, HandoverStatus, HandoverUpdate, StoredInferenceSource } from '@/types/domain';
import type { Extraction } from '@/schemas/extraction';

export interface HandoverFilters { teamId?: string; shiftId?: string; status?: HandoverStatus; from?: Date; to?: Date }

const constraints = (f: HandoverFilters): QueryConstraint[] => {
  const c: QueryConstraint[] = [];
  if (f.teamId) c.push(where('teamId', '==', f.teamId));
  if (f.shiftId) c.push(where('shiftId', '==', f.shiftId));
  if (f.status) c.push(where('status', '==', f.status));
  if (f.from) c.push(where('occurredAt', '>=', Timestamp.fromDate(f.from)));
  if (f.to) c.push(where('occurredAt', '<=', Timestamp.fromDate(f.to)));
  c.push(orderBy('occurredAt', 'desc'));
  return c;
};

export interface HandoverPage { rows: Handover[]; cursor: QueryDocumentSnapshot<DocumentData> | null; hasMore: boolean }

/** Cursor pagination for the history page (indexed, scoped, bounded). */
export async function fetchHandoverPage(orgId: string, f: HandoverFilters, pageSize: number, after?: QueryDocumentSnapshot<DocumentData> | null): Promise<HandoverPage> {
  const q = query(orgCol(orgId, 'handovers'), ...constraints(f), ...(after ? [startAfter(after)] : []), limit(pageSize + 1));
  const snap = await getDocs(q);
  const docs = snap.docs.slice(0, pageSize);
  return { rows: docs.map(toHandover), cursor: docs.at(-1) ?? null, hasMore: snap.docs.length > pageSize };
}

export function subscribeRecentHandovers(orgId: string, n: number, cb: (rows: Handover[]) => void, onError: (e: Error) => void, f: HandoverFilters = {}) {
  return onSnapshot(query(orgCol(orgId, 'handovers'), ...constraints(f), limit(n)), (s) => cb(s.docs.map(toHandover)), onError);
}

export function subscribeHandover(orgId: string, id: string, cb: (h: Handover | null) => void, onError: (e: Error) => void) {
  return onSnapshot(orgDoc(orgId, 'handovers', id), (s) => cb(s.exists() ? toHandover(s) : null), onError);
}

const updatesCol = (orgId: string, id: string) => collection(db, 'organizations', orgId, 'handovers', id, 'updates');

export function subscribeHandoverUpdates(orgId: string, id: string, cb: (rows: HandoverUpdate[]) => void, onError: (e: Error) => void) {
  return onSnapshot(query(updatesCol(orgId, id), orderBy('createdAt', 'asc'), limit(100)), (s) => cb(s.docs.map(toHandoverUpdate)), onError);
}

export interface NewHandover {
  id: string; // client-generated, stable → idempotent writes
  orgId: string;
  actor: Actor;
  teamId: string; teamName: string; shiftId: string; shiftName: string;
  assetId: string | null; assetName: string | null;
  rawNote: string;
  extraction: Extraction;
  aiAssisted: boolean;
  inferenceSource: StoredInferenceSource;
  promptVersion: string | null;
  editedAfterAi: boolean;
  syncedFromOffline: boolean;
  occurredAt: Date;
  isSyntheticSeed?: boolean;
  authorNameOverride?: string;
}

/** Stable content hash used to tell "same handover already synced" apart from a real conflict. */
export async function contentHash(h: Pick<NewHandover, 'rawNote' | 'extraction' | 'teamId' | 'shiftId' | 'assetId'>): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify([h.rawNote, h.extraction, h.teamId, h.shiftId, h.assetId]));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export type SaveResult = { kind: 'created' } | { kind: 'already-synced' } | { kind: 'conflict'; remote: Handover };

/**
 * Idempotent create. The document ID is the client-generated ID, so a retry can never create a duplicate.
 * If a document with this ID already exists with different content, nothing is overwritten and a conflict is returned.
 */
export async function saveHandover(h: NewHandover): Promise<SaveResult> {
  const ref = orgDoc(h.orgId, 'handovers', h.id);
  const hash = await contentHash(h);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    return existing.data().contentHash === hash ? { kind: 'already-synced' } : { kind: 'conflict', remote: toHandover(existing) };
  }
  const batch = writeBatch(db);
  const ex = h.extraction;
  batch.set(ref, {
    organizationId: h.orgId, teamId: h.teamId, teamName: h.teamName, shiftId: h.shiftId, shiftName: h.shiftName,
    assetId: h.assetId, assetName: h.assetName,
    authorId: h.actor.uid, authorName: h.authorNameOverride ?? h.actor.name,
    rawNote: h.rawNote, summary: ex.summary, incidents: ex.incidents, actionsTaken: ex.actionsTaken, unresolvedItems: ex.unresolvedItems,
    nextShiftInstructions: ex.nextShiftInstructions, missingInformation: ex.missingInformation,
    status: ex.unresolvedItems.length ? 'open' : 'clear',
    aiAssisted: h.aiAssisted, inferenceSource: h.inferenceSource, promptVersion: h.promptVersion, editedAfterAi: h.editedAfterAi,
    syncedFromOffline: h.syncedFromOffline, isSyntheticSeed: h.isSyntheticSeed === true, contentHash: hash,
    occurredAt: Timestamp.fromDate(h.occurredAt), createdAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: h.actor.uid,
  });
  addActivity(batch, h.orgId, h.actor, {
    type: 'handover.created', entityType: 'handover', entityId: h.id,
    summary: `${h.authorNameOverride ?? h.actor.name} handed over ${h.shiftName} shift (${h.teamName})${ex.unresolvedItems.length ? ` with ${ex.unresolvedItems.length} unresolved item${ex.unresolvedItems.length > 1 ? 's' : ''}` : ''}`,
  }, `handover-created-${h.id}`);
  await batch.commit();
  return { kind: 'created' };
}

/** Correction/update trail: appended, never edits the original confirmed record. */
export async function addHandoverUpdate(orgId: string, id: string, actor: Actor, kind: HandoverUpdate['kind'], body: string) {
  const batch = writeBatch(db);
  batch.set(doc(updatesCol(orgId, id)), { kind, body, authorId: actor.uid, authorName: actor.name, createdAt: serverTimestamp() });
  addActivity(batch, orgId, actor, { type: `handover.${kind}`, entityType: 'handover', entityId: id, summary: `${actor.name} added a ${kind} to a handover` });
  await batch.commit();
}

export async function setHandoverStatus(orgId: string, id: string, actor: Actor, status: HandoverStatus) {
  const batch = writeBatch(db);
  batch.update(orgDoc(orgId, 'handovers', id), { status, updatedAt: serverTimestamp() });
  batch.set(doc(updatesCol(orgId, id)), { kind: 'status', body: `Status set to ${status}`, authorId: actor.uid, authorName: actor.name, createdAt: serverTimestamp() });
  addActivity(batch, orgId, actor, { type: 'handover.status', entityType: 'handover', entityId: id, summary: `${actor.name} marked a handover ${status}` });
  await batch.commit();
}

/** Server-side count (aggregation query) — does not download documents. Returns null when unavailable (e.g. offline). */
export async function countHandovers(orgId: string): Promise<number | null> {
  try {
    return (await getCountFromServer(query(orgCol(orgId, 'handovers')))).data().count;
  } catch { return null; }
}
