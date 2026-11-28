import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CloudOff, CloudUpload, FilePenLine, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, EmptyState, Panel } from '@/components/ui/feedback';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { useOnline } from '@/hooks/useOnline';
import { useLocalHandovers } from '@/hooks/useLocalHandovers';
import { deleteLocal, newClientId, putLocal, type LocalHandover, type LocalStatus } from '@/lib/offline/db';
import { syncPending } from '@/lib/offline/sync';
import { when } from '@/lib/utils';

const statusUi: Record<LocalStatus, { text: string; tone: 'neutral' | 'warning' | 'info' | 'danger' }> = {
  draft: { text: 'Draft — not submitted', tone: 'neutral' }, pending: { text: 'Waiting to sync', tone: 'warning' },
  syncing: { text: 'Syncing…', tone: 'info' }, failed: { text: 'Sync failed — will retry', tone: 'danger' }, conflict: { text: 'Needs your review', tone: 'danger' },
};

export default function DraftsPage() {
  const { user } = useAuth();
  const { org } = useOrg();
  const online = useOnline();
  const toast = useToast();
  const items = useLocalHandovers(org.id, user?.uid ?? '');
  const [syncing, setSyncing] = useState(false);
  const [resolve, setResolve] = useState<LocalHandover | null>(null);
  const [discard, setDiscard] = useState<LocalHandover | null>(null);

  const syncNow = async () => {
    if (!user) return;
    setSyncing(true);
    const r = await syncPending(org.id, user.uid);
    setSyncing(false);
    toast(r.synced || r.failed || r.conflicts ? `Synced ${r.synced}. ${r.failed ? `${r.failed} failed. ` : ''}${r.conflicts ? `${r.conflicts} need review.` : ''}` : 'Nothing to sync.', r.failed || r.conflicts ? 'danger' : 'success');
  };

  const keepMineAsNew = async (it: LocalHandover) => {
    await deleteLocal(it.id);
    await putLocal({ ...it, id: newClientId(), status: 'pending', attempts: 0, lastError: null, remote: undefined });
    setResolve(null); toast('Saved as a separate handover. It will sync as a new record.', 'success');
    if (online && user) void syncPending(org.id, user.uid);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Drafts &amp; sync</h1><p className="text-muted">Handovers stored on this device only.</p></div>
        <div className="flex gap-2"><Button variant="outline" onClick={() => void syncNow()} loading={syncing} disabled={!online || !items.some((i) => i.status !== 'draft')}><RefreshCw className="size-4" aria-hidden />Sync now</Button>
          <Link to="/handovers/new" className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-on-primary">New handover</Link></div>
      </div>
      <Alert tone={online ? 'info' : 'warning'} title={online ? 'Online' : 'Offline'}>
        {online ? 'Items waiting to sync upload automatically. Nothing is overwritten: if the server already has a different version, you decide what to keep.' : 'You can keep writing. Offline access covers drafts and the app screens only — live data and AI cloud processing need a connection.'}
      </Alert>

      {items.length === 0 ? <EmptyState icon={CloudUpload} title="Nothing waiting" body="Drafts and offline handovers appear here until they’ve synced." /> : (
        <ul className="space-y-3">
          {items.map((it) => {
            const ui = statusUi[it.status];
            return (
              <li key={it.id}><Panel className="space-y-3">
                <div className="flex flex-wrap items-center gap-2"><Badge tone={ui.tone}>{it.status === 'syncing' ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : it.status === 'conflict' ? <AlertTriangle className="size-3.5" aria-hidden /> : it.status === 'pending' ? <CloudOff className="size-3.5" aria-hidden /> : null}{ui.text}</Badge><span className="text-xs text-subtle">{it.form.teamName} · {it.form.shiftName} · edited {when(new Date(it.updatedAt))}</span>{it.attempts ? <span className="text-xs text-subtle">{it.attempts} attempt{it.attempts > 1 ? 's' : ''}</span> : null}</div>
                <p className="line-clamp-3 text-sm">{it.extraction.summary || it.form.rawNote}</p>
                {it.lastError ? <p role="alert" className="text-sm text-danger">{it.lastError}</p> : null}
                <div className="flex flex-wrap gap-2">
                  {it.status === 'conflict' ? <Button size="sm" onClick={() => setResolve(it)}>Review conflict</Button> : <Link to={`/handovers/new?draft=${it.id}`} className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-sunken-soft"><FilePenLine className="size-4" aria-hidden />{it.status === 'draft' ? 'Continue' : 'Edit'}</Link>}
                  <Button size="sm" variant="ghost" onClick={() => setDiscard(it)}><Trash2 className="size-4" aria-hidden />Discard</Button>
                </div>
              </Panel></li>);
          })}
        </ul>)}

      <Dialog open={!!resolve} onOpenChange={(o) => !o && setResolve(null)} title="This handover already exists with different content" description="Nothing has been overwritten. Choose what to keep." wide
        footer={resolve ? <><Button variant="outline" onClick={async () => { await deleteLocal(resolve.id); setResolve(null); toast('Your local version was discarded. The server version is unchanged.', 'info'); }}>Keep the server version</Button><Button onClick={() => void keepMineAsNew(resolve)}>Save mine as a new handover</Button></> : undefined}>
        {resolve ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1"><h3 className="font-semibold">Your version (this device)</h3><p className="text-xs text-subtle">{resolve.authorName}</p><p className="whitespace-pre-wrap rounded-xl bg-sunken-soft p-3 text-sm">{resolve.extraction.summary || resolve.form.rawNote}</p></div>
            <div className="space-y-1"><h3 className="font-semibold">Server version</h3><p className="text-xs text-subtle">{resolve.remote?.authorName} · {when(resolve.remote?.occurredAt ? new Date(resolve.remote.occurredAt) : null)}</p><p className="whitespace-pre-wrap rounded-xl bg-sunken-soft p-3 text-sm">{resolve.remote?.summary || resolve.remote?.rawNote}</p></div>
          </div>) : null}
      </Dialog>
      <Dialog open={!!discard} onOpenChange={(o) => !o && setDiscard(null)} title="Discard this handover?" description="It only exists on this device and can’t be recovered."
        footer={<><Button variant="ghost" onClick={() => setDiscard(null)}>Keep it</Button><Button variant="danger" onClick={async () => { if (discard) await deleteLocal(discard.id); setDiscard(null); toast('Discarded.', 'info'); }}>Discard</Button></>}><p className="text-sm">Anything not yet synced will be lost.</p></Dialog>
    </div>
  );
}
