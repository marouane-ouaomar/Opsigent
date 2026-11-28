import { useMemo, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { CheckSquare, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PriorityBadge, TaskStatusBadge } from '@/components/ui/badge';
import { Alert, EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { useScope } from '@/hooks/useScope';
import { useSubscription } from '@/hooks/useSubscription';
import { assignTask, createTask, subscribeTasks, updateTaskStatus } from '@/services/data/tasks';
import { taskFormSchema, type TaskFormValues } from '@/schemas/forms';
import { friendlyError } from '@/lib/errors';
import { cn, dateOnly, label } from '@/lib/utils';
import type { Task, TaskStatus } from '@/types/domain';

const STATUSES: TaskStatus[] = ['pending', 'in_progress', 'blocked', 'completed'];

export default function TasksPage() {
  const { user } = useAuth();
  const { org, member, teams, members } = useOrg();
  const scope = useScope();
  const toast = useToast();
  const [view, setView] = useState<'all' | 'mine'>('mine');
  const [status, setStatus] = useState<TaskStatus | ''>('');
  const [teamId, setTeamId] = useState('');
  const [selected, setSelected] = useState<Task | null>(null);
  const [creating, setCreating] = useState(false);
  const actor = { uid: user?.uid ?? '', name: member.displayName };

  const filters = useMemo(() => view === 'mine'
    ? { assigneeId: actor.uid, ...(status ? { status } : {}) }
    : { ...(scope.teamId ? { teamId: scope.teamId } : teamId ? { teamId } : {}), ...(status ? { status } : {}) }, [view, status, teamId, scope.teamId, actor.uid]);
  const tasks = useSubscription<Task[]>((cb, err) => subscribeTasks(org.id, filters, 100, cb, err), [org.id, JSON.stringify(filters)], []);

  const form = useForm<TaskFormValues>({ resolver: zodResolver(taskFormSchema) as unknown as Resolver<TaskFormValues>, defaultValues: { title: '', description: '', teamId: member.teamId ?? '', assigneeId: '', priority: 'medium', dueDate: '' } });

  const submit = form.handleSubmit(async (v) => {
    try {
      const team = teams.find((t) => t.id === v.teamId); const a = scope.manager && v.assigneeId ? members.find((m) => m.uid === v.assigneeId) : undefined;
      if (!team) return;
      await createTask({ orgId: org.id, actor, title: v.title, description: v.description, teamId: team.id, teamName: team.name, priority: v.priority, dueDate: v.dueDate ? new Date(v.dueDate) : null, assigneeId: a?.uid ?? null, assigneeName: a?.displayName ?? null });
      toast('Task created.', 'success'); setCreating(false); form.reset();
    } catch (e) { toast(friendlyError(e), 'danger'); }
  });

  const change = async (t: Task, s: TaskStatus) => {
    try { await updateTaskStatus(org.id, t, actor, s); setSelected((cur) => (cur && cur.id === t.id ? { ...cur, status: s } : cur)); toast(`Marked ${label(s).toLowerCase()}.`, 'success'); }
    catch (e) { toast(friendlyError(e), 'danger'); }
  };
  const canUpdate = (t: Task) => scope.manager || t.assigneeId === actor.uid;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Tasks</h1><p className="text-muted">Work carried between shifts.</p></div>
        <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden />New task</Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Task view" className="inline-flex gap-1 rounded-full bg-sunken p-1">
          {([['mine', 'Assigned to me'], ['all', scope.manager ? 'All tasks' : 'My team']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={cn('min-h-10 rounded-full px-4 text-sm font-semibold', view === k ? 'bg-surface shadow-card' : 'text-muted')}>{l}</button>)}
        </div>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus | '')} className="w-44"><option value="">Any status</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</Select>
        {view === 'all' && scope.manager ? <Select aria-label="Team" value={teamId} onChange={(e) => setTeamId(e.target.value)} className="w-52"><option value="">All teams</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select> : null}
      </div>

      {tasks.error ? <ErrorState body={friendlyError(tasks.error)} /> : tasks.loading ? <ListSkeleton /> : tasks.data.length === 0 ? (
        <EmptyState icon={CheckSquare} title={view === 'mine' ? 'Nothing assigned to you' : 'No tasks match'} body="Tasks appear here when a handover leaves work open or a supervisor assigns something." />
      ) : (
        <ul className="divide-y divide-line">
          {tasks.data.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 py-3.5">
              <button onClick={() => setSelected(t)} className="min-w-0 flex-1 text-left">
                <span className={cn('block font-semibold', t.status === 'completed' && 'text-subtle line-through')}>{t.title}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted"><PriorityBadge value={t.priority} /><TaskStatusBadge value={t.status} />{t.teamName} · {t.assigneeName ?? 'Unassigned'}{t.dueDate ? ` · due ${dateOnly(t.dueDate)}` : ''}</span>
              </button>
              {canUpdate(t) && t.status !== 'completed' ? <Button size="sm" variant={t.status === 'pending' ? 'accent' : 'outline'} onClick={() => void change(t, t.status === 'pending' ? 'in_progress' : 'completed')}>{t.status === 'pending' ? 'Start' : 'Complete'}</Button> : null}
            </li>))}
        </ul>)}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)} title={selected?.title ?? ''} description={selected ? `${selected.teamName} · created by ${selected.createdByName}` : undefined}>
        {selected ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2"><PriorityBadge value={selected.priority} /><TaskStatusBadge value={selected.status} /></div>
            {selected.description ? <p className="whitespace-pre-wrap text-sm">{selected.description}</p> : null}
            <dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-subtle">Assigned to</dt><dd className="font-medium">{selected.assigneeName ?? 'Unassigned'}</dd></div><div><dt className="text-subtle">Due</dt><dd className="font-medium">{dateOnly(selected.dueDate)}</dd></div><div><dt className="text-subtle">Completed</dt><dd className="font-medium">{dateOnly(selected.completedAt)}</dd></div></dl>
            {selected.handoverId ? <Link to={`/handovers/${selected.handoverId}`} className="text-sm font-semibold underline underline-offset-4">View source handover</Link> : null}
            {selected.incidentId ? <Link to={`/incidents/${selected.incidentId}`} className="ml-4 text-sm font-semibold underline underline-offset-4">View incident</Link> : null}
            {canUpdate(selected) ? <Field label="Status">{(f) => <Select id={f.id} value={selected.status} onChange={(e) => void change(selected, e.target.value as TaskStatus)}>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</Select>}</Field> : <Alert tone="info">Only the assignee or a supervisor can change this task’s status.</Alert>}
            {scope.manager ? <Field label="Assign to" hint="Assignment is always a human decision.">{(f) => <Select id={f.id} value={selected.assigneeId ?? ''} onChange={async (e) => { const m = members.find((x) => x.uid === e.target.value); try { await assignTask(org.id, selected, actor, m ? { id: m.uid, name: m.displayName } : null); setSelected({ ...selected, assigneeId: m?.uid ?? null, assigneeName: m?.displayName ?? null }); toast('Assignment updated.', 'success'); } catch (er) { toast(friendlyError(er), 'danger'); } }}><option value="">Unassigned</option>{members.map((m) => <option key={m.uid} value={m.uid}>{m.displayName}</option>)}</Select>}</Field> : null}
          </div>) : null}
      </Dialog>

      <Dialog open={creating} onOpenChange={setCreating} title="New task" footer={<><Button variant="ghost" onClick={() => setCreating(false)}>Cancel</Button><Button onClick={() => void submit()} loading={form.formState.isSubmitting}>Create task</Button></>}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
          <Field label="Title" error={form.formState.errors.title?.message}>{(f) => <Input id={f.id} {...form.register('title')} aria-invalid={f.invalid} />}</Field>
          <Field label="Description" hint="Optional">{(f) => <Textarea id={f.id} {...form.register('description')} />}</Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Team" error={form.formState.errors.teamId?.message}>{(f) => <Select id={f.id} {...form.register('teamId')} disabled={!scope.manager}>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>}</Field>
            <Field label="Priority">{(f) => <Select id={f.id} {...form.register('priority')}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select>}</Field>
            {scope.manager ? <Field label="Assign to">{(f) => <Select id={f.id} {...form.register('assigneeId')}><option value="">Unassigned</option>{members.map((m) => <option key={m.uid} value={m.uid}>{m.displayName}</option>)}</Select>}</Field> : null}
            <Field label="Due date" hint="Optional">{(f) => <Input id={f.id} type="date" {...form.register('dueDate')} />}</Field>
          </div>
          {!scope.manager ? <p className="text-xs text-subtle">Tasks you create are unassigned; a supervisor assigns them.</p> : null}
        </form>
      </Dialog>
    </div>
  );
}
