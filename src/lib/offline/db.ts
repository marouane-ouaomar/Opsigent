import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Extraction } from '@/schemas/extraction';
import type { StoredInferenceSource } from '@/types/domain';

/**
 * IndexedDB holds ONLY the user's own unsent handovers (drafts + sync queue). It is separate from Firestore's offline cache.
 * AI prompts and responses are never stored here beyond the user's own note and the extraction they reviewed.
 */
export type LocalStatus = 'draft' | 'pending' | 'syncing' | 'failed' | 'conflict';

export interface LocalHandover {
  id: string;
  orgId: string;
  uid: string;
  authorName: string;
  status: LocalStatus;
  createdAt: number;
  updatedAt: number;
  attempts: number;
  lastError: string | null;
  form: { teamId: string; teamName: string; shiftId: string; shiftName: string; assetId: string | null; assetName: string | null; rawNote: string };
  extraction: Extraction;
  aiAssisted: boolean;
  inferenceSource: StoredInferenceSource;
  promptVersion: string | null;
  editedAfterAi: boolean;
  occurredAt: number;
  /** Present when status === 'conflict': a snapshot of the remote record that differs from this one. */
  remote?: { authorName: string; summary: string; rawNote: string; occurredAt: number | null };
}

interface Schema extends DBSchema {
  handovers: { key: string; value: LocalHandover; indexes: { 'by-user': [string, string]; 'by-status': string } };
}

let dbp: Promise<IDBPDatabase<Schema>> | null = null;
const getDb = () =>
  (dbp ??= openDB<Schema>('opsigent-offline', 1, {
    upgrade(db) {
      const s = db.createObjectStore('handovers', { keyPath: 'id' });
      s.createIndex('by-user', ['orgId', 'uid']);
      s.createIndex('by-status', 'status');
    },
  }));

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
export const subscribeLocal = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export async function putLocal(item: LocalHandover): Promise<void> {
  await (await getDb()).put('handovers', { ...item, updatedAt: Date.now() });
  notify();
}
export async function getLocal(id: string): Promise<LocalHandover | undefined> {
  return (await getDb()).get('handovers', id);
}
export async function listLocal(orgId: string, uid: string): Promise<LocalHandover[]> {
  const rows = await (await getDb()).getAllFromIndex('handovers', 'by-user', [orgId, uid]);
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}
export async function deleteLocal(id: string): Promise<void> {
  await (await getDb()).delete('handovers', id);
  notify();
}
export const newClientId = () => crypto.randomUUID();
