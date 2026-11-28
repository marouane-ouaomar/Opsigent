import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { IncidentStatusBadge, PriorityBadge, TaskStatusBadge } from '@/components/ui/badge';
import { ListSkeleton, Section } from '@/components/ui/feedback';
import type { SharedData } from './types';

const order = { high: 0, medium: 1, low: 2 } as const;

/** The 30-second view: the few things that most need a person's attention right now. */
export default function SummaryTab({ tasks, incidents, tasksLoading, incidentsLoading }: SharedData) {
  const top = [...tasks].sort((a, b) => (a.status === 'blocked' ? -1 : 0) - (b.status === 'blocked' ? -1 : 0) || order[a.priority] - order[b.priority]).slice(0, 4);
  const incs = incidents.slice(0, 3);
  const more = (n: number, shown: number, to: string, noun: string) => n > shown ? <Link to={to} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline underline-offset-4">See all {n} {noun}<ArrowRight className="size-4" aria-hidden /></Link> : null;

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <Section title="Needs attention">
        {tasksLoading ? <ListSkeleton rows={3} /> : top.length === 0 ? <p className="rounded-2xl bg-sunken-soft p-4 text-sm text-muted">Nothing outstanding. Nice work.</p> : (
          <ul className="divide-y divide-line">
            {top.map((t) => (
              <li key={t.id} className="space-y-1.5 py-3">
                <p className="font-medium">{t.title}</p>
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted"><PriorityBadge value={t.priority} /><TaskStatusBadge value={t.status} />{t.assigneeName ?? 'Unassigned'}</p>
              </li>))}
          </ul>)}
        {more(tasks.length, top.length, '/tasks', 'tasks')}
      </Section>

      <Section title="Active incidents">
        {incidentsLoading ? <ListSkeleton rows={2} /> : incs.length === 0 ? <p className="rounded-2xl bg-sunken-soft p-4 text-sm text-muted">No open incidents.</p> : (
          <ul className="divide-y divide-line">
            {incs.map((i) => (
              <li key={i.id}><Link to={`/incidents/${i.id}`} className="block space-y-1.5 py-3"><span className="font-medium">{i.title}</span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-muted"><IncidentStatusBadge value={i.status} /><PriorityBadge value={i.severity} />{i.teamName}</span></Link></li>))}
          </ul>)}
        {more(incidents.length, incs.length, '/incidents', 'incidents')}
      </Section>
    </div>
  );
}
