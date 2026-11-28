import { deleteLocal, listLocal, putLocal, type LocalHandover } from './db';
import { saveHandover, type NewHandover } from '@/services/data/handovers';
import { friendlyError } from '@/lib/errors';

export interface SyncSummary { synced: number; failed: number; conflicts: number }

let running = false;

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error('The server did not respond in time.')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

export const toNewHandover = (l: LocalHandover): NewHandover => ({
  id: l.id, orgId: l.orgId, actor: { uid: l.uid, name: l.authorName },
  ...l.form, extraction: l.extraction, aiAssisted: l.aiAssisted, inferenceSource: l.inferenceSource, promptVersion: l.promptVersion,
  editedAfterAi: l.editedAfterAi, syncedFromOffline: true, occurredAt: new Date(l.occurredAt),
});

/** Sync ONE local handover. Never overwrites: an existing remote doc with different content becomes a visible conflict. */
export async function syncOne(item: LocalHandover, send: typeof saveHandover = saveHandover): Promise<'synced' | 'failed' | 'conflict'> {
  await putLocal({ ...item, status: 'syncing', attempts: item.attempts + 1 });
  try {
    const res = await withTimeout(send(toNewHandover(item)), 20000);
    if (res.kind === 'conflict') {
      await putLocal({
        ...item, status: 'conflict', attempts: item.attempts + 1, lastError: null,
        remote: { authorName: res.remote.authorName, summary: res.remote.summary, rawNote: res.remote.rawNote, occurredAt: res.remote.occurredAt?.getTime() ?? null },
      });
      return 'conflict';
    }
    await deleteLocal(item.id); // 'created' or 'already-synced'
    return 'synced';
  } catch (e) {
    await putLocal({ ...item, status: 'failed', attempts: item.attempts + 1, lastError: friendlyError(e) });
    return 'failed';
  }
}

/** Process the whole queue sequentially. Safe to call repeatedly (guarded) and idempotent thanks to client-generated IDs. */
export async function syncPending(orgId: string, uid: string, send?: typeof saveHandover): Promise<SyncSummary> {
  const summary: SyncSummary = { synced: 0, failed: 0, conflicts: 0 };
  if (running) return summary;
  running = true;
  try {
    const items = (await listLocal(orgId, uid)).filter((i) => i.status === 'pending' || i.status === 'failed' || i.status === 'syncing');
    for (const item of items) {
      const r = await syncOne(item, send);
      if (r === 'synced') summary.synced++; else if (r === 'failed') summary.failed++; else summary.conflicts++;
    }
  } finally {
    running = false;
  }
  return summary;
}
