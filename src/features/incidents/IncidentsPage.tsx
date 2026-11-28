import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Plus, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge, IncidentStatusBadge, PriorityBadge } from '@/components/ui/badge';
import { Alert, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { useScope } from '@/hooks/useScope';
import { useSubscription } from '@/hooks/useSubscription';
import { createIncident, subscribeIncidents } from '@/services/data/incidents';
import { incidentFormSchema, type IncidentFormValues } from '@/schemas/forms';
import { friendlyError } from '@/lib/errors';
import { label, ago } from '@/lib/utils';
import type { Incident, IncidentStatus } from '@/types/domain';

export default function IncidentsPage() {
  const { user } = useAuth();
  const { org, member, teams, assets } = useOrg();
  const scope = useScope();
  const toast = useToast();
  const nav = useNavigate();
  const [status, setStatus] = useState<IncidentStatus | ''>('');
  const [teamId, setTeamId] = useState('');
  const [open, setOpen] = useState(false);
  const filters = { ...(scope.teamId ? { teamId: scope.teamId } : teamId ? { teamId } : {}), ...(status ? { status } : {}) };
  const list = useSubscription<Incident[]>((cb, err) => subscribeIncidents(org.id, filters, 100, cb, err), [org.id, JSON.stringify(filters)], []);

  const form = useForm<IncidentFormValues>({ resolver: zodResolver(incidentFormSchema) as unknown as Resolver<IncidentFormValues>, defaultValues: { title: '', description: '', assetId: '', teamId: member.teamId ?? '', severity: 'medium', safetyRelated: false } });
  const submit = form.handleSubmit(async (v) => {
    const team = teams.find((t) => t.id === v.teamId); const asset = assets.find((a) => a.id === v.assetId);
    if (!team || !user) return;
    try {
      const id = await createIncident({ orgId: org.id, actor: { uid: user.uid, name: member.displayName }, title: v.title, description: v.description, assetId: asset?.id ?? null, assetName: asset?.name ?? null, teamId: team.id, teamName: team.name, severity: v.severity, safetyRelated: v.safetyRelated });
      toast('Incident reported.', 'success'); setOpen(false); form.reset(); nav(`/incidents/${id}`);
    } catch (e) { toast(friendlyError(e), 'danger'); }
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Incidents</h1><p className="text-muted">Equipment issues, interruptions and delays.</p></div>
        <Button onClick={() => setOpen(true)}><Plus className="size-4" aria-hidden />Report incident</Button>
      </div>
      <div className="flex flex-wrap gap-3">
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as IncidentStatus | '')} className="w-48"><option value="">Any status</option>{(['reported', 'under_review', 'in_progress', 'resolved'] as const).map((s) => <option key={s} value={s}>{label(s)}</option>)}</Select>
        {scope.manager ? <Select aria-label="Team" value={teamId} onChange={(e) => setTeamId(e.target.value)} className="w-52"><option value="">All teams</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select> : null}
      </div>
      {list.error ? <ErrorState body={friendlyError(list.error)} /> : list.loading ? <ListSkeleton /> : list.data.length === 0 ? <EmptyState icon={AlertTriangle} title="No incidents" body="Nothing reported that matches these filters." /> : (
        <ul className="divide-y divide-line">
          {list.data.map((i) => (
            <li key={i.id}><Link to={`/incidents/${i.id}`} className="flex flex-col gap-1.5 py-4 hover:bg-sunken-soft/60 sm:-mx-2 sm:rounded-xl sm:px-2">
              <span className="font-semibold">{i.title}</span>
              <span className="flex flex-wrap items-center gap-2 text-xs text-muted"><IncidentStatusBadge value={i.status} /><PriorityBadge value={i.severity} />{i.safetyRelated ? <Badge tone="danger"><ShieldAlert className="size-3.5" aria-hidden />Safety — needs human assessment</Badge> : null}{i.assetName ?? 'No equipment'} · {i.teamName} · {i.assigneeName ? `owner ${i.assigneeName}` : 'unassigned'} · {ago(i.createdAt)}</span>
            </Link></li>))}
        </ul>)}

      <Dialog open={open} onOpenChange={setOpen} title="Report an incident" wide footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => void submit()} loading={form.formState.isSubmitting}>Report incident</Button></>}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
          <Field label="Title" error={form.formState.errors.title?.message}>{(f) => <Input id={f.id} {...form.register('title')} aria-invalid={f.invalid} />}</Field>
          <Field label="What happened?" error={form.formState.errors.description?.message}>{(f) => <Textarea id={f.id} {...form.register('description')} aria-invalid={f.invalid} />}</Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Team" error={form.formState.errors.teamId?.message}>{(f) => <Select id={f.id} {...form.register('teamId')} disabled={!scope.manager}>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>}</Field>
            <Field label="Equipment or area">{(f) => <Select id={f.id} {...form.register('assetId')}><option value="">None</option>{assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>}</Field>
            <Field label="Severity" hint="Your assessment.">{(f) => <Select id={f.id} {...form.register('severity')}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select>}</Field>
          </div>
          <Checkbox {...form.register('safetyRelated')} label="This may be safety-related and needs a supervisor’s assessment" />
          <Alert tone="info">If anyone is at immediate risk, follow your site’s emergency procedure first. Opsigent doesn’t make safety decisions.</Alert>
        </form>
      </Dialog>
    </div>
  );
}
