import { doc, limit, onSnapshot, orderBy, query, serverTimestamp, type WriteBatch } from 'firebase/firestore';
import { orgCol, toActivity } from './convert';
import type { ActivityEntry } from '@/types/domain';

export interface Actor { uid: string; name: string }

/** Appends an immutable activity entry inside an existing batch so state change + audit entry commit together. */
export function addActivity(batch: WriteBatch, orgId: string, actor: Actor, a: Pick<ActivityEntry, 'type' | 'entityType' | 'entityId' | 'summary'>, id?: string) {
  // A deterministic id (when given) makes retried writes idempotent instead of duplicating the audit entry.
  const ref = id ? doc(orgCol(orgId, 'activity'), id) : doc(orgCol(orgId, 'activity'));
  batch.set(ref, { ...a, organizationId: orgId, actorId: actor.uid, actorName: actor.name, createdAt: serverTimestamp() });
}

export function subscribeActivity(orgId: string, n: number, cb: (rows: ActivityEntry[]) => void, onError: (e: Error) => void) {
  return onSnapshot(query(orgCol(orgId, 'activity'), orderBy('createdAt', 'desc'), limit(n)), (s) => cb(s.docs.map(toActivity)), onError);
}
