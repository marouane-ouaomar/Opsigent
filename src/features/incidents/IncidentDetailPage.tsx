import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IncidentStatusBadge, PriorityBadge } from '@/components/ui/badge';
import { Alert, EmptyState, ErrorState, ListSkeleton, Section } from '@/components/ui/feedback';
import { Field, Select, Textarea } from '@/components/ui/form';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { useScope } from '@/hooks/useScope';
import { useSubscription } from '@/hooks/useSubscription';
import { assignIncident, changeIncidentStatus, subscribeIncident, subscribeIncidentHistory } from '@/services/data/incidents';
import { friendlyError } from '@/lib/errors';
import { label, when } from '@/lib/utils';
import type { Incident, IncidentHistory, IncidentStatus } from '@/types/domain';

export default function IncidentDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { org, member, members } = useOrg();
  const { manager } = useScope();
  const toast = useToast();
  const inc = useSubscription<Incident | null>((cb, err) => subscribeIncident(org.id, id, cb, err), [org.id, id], null);
  const hist = useSubscription<IncidentHistory[]>((cb, err) => subscribeIncidentHistory(org.id, id, cb, err), [org.id, id], []);
  const [next, setNext] = useState<IncidentStatus>('under_review'); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const actor = { uid: user?.uid ?? '', name: member.displayName };

  if (inc.loading) return <ListSkeleton rows={3} />;
  if (inc.error) return <ErrorState body={friendlyError(inc.error)} />;
  const i = inc.data;
  if (!i) return <EmptyState icon={ShieldAlert} title="Incident not found" body="It may have been removed or you may not have access." action={<Link to="/incidents" className="font-semibold underline">Back to incidents</Link>} />;

  const update = async () => {
    setBusy(true);
    try { await changeIncidentStatus(org.id, i, actor, next, note.trim()); setNote(''); toast('Status updated.', 'success'); } catch (e) { toast(friendlyError(e), 'danger'); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <Link to="/incidents" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="size-4" aria-hidden />Incidents</Link>
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2"><IncidentStatusBadge value={i.status} /><PriorityBadge value={i.severity} /></div>
        <h1 className="text-2xl font-bold">{i.title}</h1>
        <p className="text-sm text-muted">{i.assetName ?? 'No equipment'} · {i.teamName} · reported by {i.reporterName} · {when(i.createdAt)}</p>
      </header>
      {i.safetyRelated ? <Alert tone="danger" title="Flagged as possibly safety-related">A qualified person must assess this. Opsigent does not advise on restarting, shutting down or repairing equipment.</Alert> : null}
      <p className="whitespace-pre-wrap leading-relaxed">{i.description}</p>
      {i.handoverId ? <Link to={`/handovers/${i.handoverId}`} className="text-sm font-semibold underline underline-offset-4">View related handover</Link> : null}

      {manager ? (
        <Section title="Manage">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Responsible person" hint="Assignment is a human decision.">{(f) => <Select id={f.id} value={i.assigneeId ?? ''} onChange={async (e) => { const m = members.find((x) => x.uid === e.target.value); try { await assignIncident(org.id, i, actor, m ? { id: m.uid, name: m.displayName } : null); toast('Assignment updated.', 'success'); } catch (er) { toast(friendlyError(er), 'danger'); } }}><option value="">Unassigned</option>{members.map((m) => <option key={m.uid} value={m.uid}>{m.displayName}</option>)}</Select>}</Field>
            <Field label="Change status">{(f) => <Select id={f.id} value={next} onChange={(e) => setNext(e.target.value as IncidentStatus)}>{(['reported', 'under_review', 'in_progress', 'resolved'] as const).filter((s) => s !== i.status).map((s) => <option key={s} value={s}>{label(s)}</option>)}</Select>}</Field>
          </div>
          <Textarea aria-label="Status note" placeholder="Note for the history (optional)" value={note} onChange={(e) => setNote(e.target.value)} className="min-h-20" />
          <Button onClick={() => void update()} loading={busy}>Update status</Button>
        </Section>) : <p className="text-sm text-subtle">Supervisors manage status and assignment{i.assigneeName ? `. Responsible: ${i.assigneeName}` : ''}.</p>}

      <Section title="History">
        <ol className="space-y-4 border-l-2 border-line pl-5">
          {hist.data.map((h) => (<li key={h.id} className="space-y-0.5"><p className="text-sm"><strong>{h.from ? `${label(h.from)} → ${label(h.to)}` : label(h.to)}</strong> · {h.actorName}</p><p className="text-xs text-subtle">{when(h.createdAt)}</p>{h.note ? <p className="text-sm">{h.note}</p> : null}</li>))}
        </ol>
        <p className="text-xs text-subtle">The history is append-only and can’t be edited.</p>
      </Section>
    </div>
  );
}
