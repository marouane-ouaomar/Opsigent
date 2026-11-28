import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { IncidentStatusBadge, PriorityBadge, TaskStatusBadge } from '@/components/ui/badge';
import { ListSkeleton, Section } from '@/components/ui/feedback';
import { useOrg } from '@/app/OrgProvider';
import { useScope } from '@/hooks/useScope';
import { useSubscription } from '@/hooks/useSubscription';
import { subscribeTasks } from '@/services/data/tasks';
import { ago } from '@/lib/utils';
import type { Task } from '@/types/domain';
import type { SharedData } from './types';

/** Everything open, grouped by kind. Longer lists than the Summary tab. */
export default function WorkTab({ tasks, incidents, tasksLoading, incidentsLoading }: SharedData) {
  const { org } = useOrg();
  const scope = useScope();
  const done = useSubscription<Task[]>((cb, err) => subscribeTasks(org.id, { ...(scope.teamId ? { teamId: scope.teamId } : {}), status: 'completed' }, 5, cb, err), [org.id, scope.teamId], []);

  return (
    <div className="space-y-10">
      <div className="grid gap-8 lg:grid-cols-2">
        <Section title={`Tasks (${tasks.length})`} action={<Link to="/tasks" className="text-sm font-semibold underline underline-offset-4">Manage</Link>}>
          {tasksLoading ? <ListSkeleton rows={3} /> : tasks.length === 0 ? <p className="text-sm text-muted">No outstanding tasks.</p> : (
            <ul className="divide-y divide-line">{tasks.slice(0, 8).map((t) => (
              <li key={t.id} className="space-y-1.5 py-3"><p className="font-medium">{t.title}</p>
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted"><PriorityBadge value={t.priority} /><TaskStatusBadge value={t.status} />{t.teamName} · {t.assigneeName ?? 'Unassigned'}</p></li>))}</ul>)}
        </Section>
        <Section title={`Incidents (${incidents.length})`} action={<Link to="/incidents" className="text-sm font-semibold underline underline-offset-4">Manage</Link>}>
          {incidentsLoading ? <ListSkeleton rows={3} /> : incidents.length === 0 ? <p className="text-sm text-muted">No open incidents.</p> : (
            <ul className="divide-y divide-line">{incidents.slice(0, 8).map((i) => (
              <li key={i.id}><Link to={`/incidents/${i.id}`} className="block space-y-1.5 py-3"><span className="font-medium">{i.title}</span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-muted"><IncidentStatusBadge value={i.status} /><PriorityBadge value={i.severity} />{i.teamName} · {i.assigneeName ? `owner ${i.assigneeName}` : 'no owner yet'}</span></Link></li>))}</ul>)}
        </Section>
      </div>
      {done.data.length ? (
        <Section title="Recently completed">
          <ul className="space-y-2 text-sm">{done.data.map((t) => <li key={t.id} className="flex items-center gap-2"><CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden /><span className="flex-1">{t.title}</span><span className="text-xs text-subtle">{ago(t.completedAt)}</span></li>)}</ul>
        </Section>) : null}
    </div>
  );
}
