import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listLocal, putLocal, type LocalHandover } from './db';
import { syncPending } from './sync';
import { emptyExtraction } from '@/schemas/extraction';

vi.mock('@/services/data/handovers', () => ({ saveHandover: vi.fn() }));

const item = (id: string, over: Partial<LocalHandover> = {}): LocalHandover => ({
  id, orgId: 'o', uid: 'u', authorName: 'Test', status: 'pending', createdAt: 1, updatedAt: 1, attempts: 0, lastError: null,
  form: { teamId: 't', teamName: 'T', shiftId: 's', shiftName: 'S', assetId: null, assetName: null, rawNote: 'note ' + id },
  extraction: emptyExtraction(), aiAssisted: false, inferenceSource: null, promptVersion: null, editedAfterAi: false, occurredAt: 1, ...over,
});

describe('offline sync queue', () => {
  beforeEach(async () => { for (const l of await listLocal('o', 'u')) await (await import('./db')).deleteLocal(l.id); });

  it('syncs pending items and removes them from the queue', async () => {
    await putLocal(item('a')); await putLocal(item('b'));
    const send = vi.fn().mockResolvedValue({ kind: 'created' });
    const r = await syncPending('o', 'u', send);
    expect(r).toEqual({ synced: 2, failed: 0, conflicts: 0 });
    expect(send).toHaveBeenCalledTimes(2);
    expect(await listLocal('o', 'u')).toHaveLength(0);
  });
  it('treats an already-synced document as success (idempotent retry)', async () => {
    await putLocal(item('a'));
    const r = await syncPending('o', 'u', vi.fn().mockResolvedValue({ kind: 'already-synced' }));
    expect(r.synced).toBe(1);
  });
  it('keeps failed items with the error and attempt count, and retries later', async () => {
    await putLocal(item('a'));
    const r = await syncPending('o', 'u', vi.fn().mockRejectedValue(new Error('boom')));
    expect(r.failed).toBe(1);
    const [row] = await listLocal('o', 'u');
    expect(row?.status).toBe('failed');
    expect(row?.attempts).toBe(1);
    const r2 = await syncPending('o', 'u', vi.fn().mockResolvedValue({ kind: 'created' }));
    expect(r2.synced).toBe(1);
  });
  it('never overwrites: a differing remote becomes a conflict and is kept locally', async () => {
    await putLocal(item('a'));
    const remote = { authorName: 'Other', summary: 'remote', rawNote: 'remote note', occurredAt: new Date(5) };
    const r = await syncPending('o', 'u', vi.fn().mockResolvedValue({ kind: 'conflict', remote }));
    expect(r.conflicts).toBe(1);
    const [row] = await listLocal('o', 'u');
    expect(row?.status).toBe('conflict');
    expect(row?.remote?.summary).toBe('remote');
    expect(row?.form.rawNote).toBe('note a');
  });
  it('does not touch drafts that were never submitted', async () => {
    await putLocal(item('d', { status: 'draft' }));
    const send = vi.fn();
    await syncPending('o', 'u', send);
    expect(send).not.toHaveBeenCalled();
  });
});
