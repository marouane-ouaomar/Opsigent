import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CloudUpload, FlaskConical, ListChecks, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge, HandoverStatusBadge } from '@/components/ui/badge';
import { Alert, Avatar, EmptyState, ErrorState, ListSkeleton, Panel, Section } from '@/components/ui/feedback';
import { Textarea } from '@/components/ui/form';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { InferenceBadge } from '@/components/ai/InferenceBadge';
import { ExtractionEditor } from '@/components/handovers/ExtractionEditor';
import { SuggestedActions } from '@/components/handovers/SuggestedActions';
import { sourceOf } from '@/components/handovers/HandoverRow';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { useSubscription } from '@/hooks/useSubscription';
import { addHandoverUpdate, setHandoverStatus, subscribeHandover, subscribeHandoverUpdates } from '@/services/data/handovers';
import { friendlyError } from '@/lib/errors';
import { label, when } from '@/lib/utils';
import { isSupervisor, type Handover, type HandoverUpdate } from '@/types/domain';

export default function HandoverDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { org, member } = useOrg();
  const toast = useToast();
  const h = useSubscription<Handover | null>((cb, err) => subscribeHandover(org.id, id, cb, err), [org.id, id], null);
  const updates = useSubscription<HandoverUpdate[]>((cb, err) => subscribeHandoverUpdates(org.id, id, cb, err), [org.id, id], []);
  const [body, setBody] = useState(''); const [kind, setKind] = useState<'correction' | 'note'>('correction');
  const [busy, setBusy] = useState(false); const [tasksOpen, setTasksOpen] = useState(false);
  const actor = { uid: user?.uid ?? '', name: member.displayName };

  if (h.loading) return <ListSkeleton rows={4} />;
  if (h.error) return <ErrorState body={friendlyError(h.error)} />;
  const ho = h.data;
  if (!ho) return <EmptyState icon={ListChecks} title="Handover not found" body="It may have been removed, or it hasn’t synced yet." action={<Link to="/handovers" className="font-semibold underline">Back to handovers</Link>} />;

  const canAnnotate = isSupervisor(member.role) || ho.authorId === actor.uid;
  const submit = async () => {
    if (!body.trim()) return;
    setBusy(true);
    try { await addHandoverUpdate(org.id, ho.id, actor, kind, body.trim()); setBody(''); toast(kind === 'correction' ? 'Correction added.' : 'Note added.', 'success'); }
    catch (e) { toast(friendlyError(e), 'danger'); } finally { setBusy(false); }
  };
  const setStatus = async (s: 'reviewed' | 'open' | 'clear') => {
    try { await setHandoverStatus(org.id, ho.id, actor, s); toast('Status updated.', 'success'); } catch (e) { toast(friendlyError(e), 'danger'); }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <Link to="/handovers" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="size-4" aria-hidden />Handovers</Link>
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2"><HandoverStatusBadge value={ho.status} /><InferenceBadge source={sourceOf(ho)} />
          {ho.editedAfterAi ? <Badge tone="info">Edited after AI</Badge> : null}
          {ho.syncedFromOffline ? <Badge><CloudUpload className="size-3.5" aria-hidden />Synced from offline</Badge> : <Badge tone="success"><CheckCircle2 className="size-3.5" aria-hidden />Synced</Badge>}
          {ho.isSyntheticSeed ? <Badge><FlaskConical className="size-3.5" aria-hidden />Synthetic demo data</Badge> : null}</div>
        <h1 className="text-2xl font-bold">{ho.teamName} · {ho.shiftName} shift{ho.assetName ? ` · ${ho.assetName}` : ''}</h1>
        <div className="flex items-center gap-3 text-sm text-muted"><Avatar name={ho.authorName} /><span><strong className="text-fg">{ho.authorName}</strong> · handover {when(ho.occurredAt)} · saved {when(ho.createdAt)}</span></div>
        {ho.aiAssisted && ho.promptVersion ? <p className="text-xs text-subtle">AI-assisted, prompt version {ho.promptVersion}. Confirmed by the author.</p> : null}
        {isSupervisor(member.role) ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {ho.status !== 'reviewed' ? <Button size="sm" onClick={() => void setStatus('reviewed')}><CheckCircle2 className="size-4" aria-hidden />Mark reviewed</Button> : <Button size="sm" variant="outline" onClick={() => void setStatus(ho.unresolvedItems.length ? 'open' : 'clear')}><RotateCcw className="size-4" aria-hidden />Reopen</Button>}
            <Button size="sm" variant="outline" onClick={() => setTasksOpen(true)}>Create tasks from this handover</Button>
          </div>) : null}
      </header>

      {ho.unresolvedItems.length ? <Alert tone="warning" title={`${ho.unresolvedItems.length} item${ho.unresolvedItems.length > 1 ? 's' : ''} still open for the next shift`} /> : null}

      <Section title="Original note"><div className="whitespace-pre-wrap rounded-2xl border border-line bg-sunken-soft p-4 leading-relaxed">{ho.rawNote}</div></Section>
      <Section title="Confirmed structure"><ExtractionEditor value={{ summary: ho.summary, incidents: ho.incidents, actionsTaken: ho.actionsTaken, unresolvedItems: ho.unresolvedItems, nextShiftInstructions: ho.nextShiftInstructions, missingInformation: ho.missingInformation }} onChange={() => undefined} readOnly /></Section>

      <Section title="Corrections and updates">
        <p className="text-sm text-muted">The confirmed record never changes. Corrections are added underneath with who and when.</p>
        {updates.data.length === 0 ? <p className="text-sm text-subtle">No corrections yet.</p> : (
          <ol className="space-y-4 border-l-2 border-line pl-5">
            {updates.data.map((u) => (<li key={u.id} className="space-y-1"><div className="flex flex-wrap items-center gap-2 text-sm"><Badge tone={u.kind === 'correction' ? 'warning' : 'neutral'}>{label(u.kind)}</Badge><strong>{u.authorName}</strong><span className="text-subtle">{when(u.createdAt)}</span></div><p className="whitespace-pre-wrap">{u.body}</p></li>))}
          </ol>)}
        {canAnnotate ? (
          <Panel className="space-y-3">
            <div className="flex gap-2" role="radiogroup" aria-label="Type">{(['correction', 'note'] as const).map((k) => <button key={k} role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`min-h-10 rounded-full px-4 text-sm font-semibold ${kind === k ? 'bg-primary text-on-primary' : 'bg-sunken text-fg'}`}>{label(k)}</button>)}</div>
            <Textarea aria-label="Correction or note" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-24" placeholder={kind === 'correction' ? 'What was wrong, and what is correct?' : 'Add context for the next shift.'} />
            <Button onClick={() => void submit()} loading={busy} disabled={!body.trim()}>Add {kind}</Button>
          </Panel>) : <p className="text-sm text-subtle">Only the author and supervisors can add corrections.</p>}
      </Section>

      <Dialog open={tasksOpen} onOpenChange={setTasksOpen} title="Create from this handover" wide>
        <SuggestedActions handoverId={ho.id} teamId={ho.teamId} teamName={ho.teamName} extraction={{ summary: ho.summary, incidents: ho.incidents, actionsTaken: ho.actionsTaken, unresolvedItems: ho.unresolvedItems, nextShiftInstructions: ho.nextShiftInstructions, missingInformation: ho.missingInformation }} />
      </Dialog>
    </div>
  );
}
