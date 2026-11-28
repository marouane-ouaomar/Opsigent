import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightCircle, Radio } from 'lucide-react';
import { Badge, HandoverStatusBadge, IncidentStatusBadge, PriorityBadge } from '@/components/ui/badge';
import { Alert, EmptyState, ErrorState, ListSkeleton, Panel, Section } from '@/components/ui/feedback';
import { useOrg } from '@/app/OrgProvider';
import { useScope } from '@/hooks/useScope';
import { useSubscription } from '@/hooks/useSubscription';
import { subscribeRecentHandovers } from '@/services/data/handovers';
import { subscribeIncidents } from '@/services/data/incidents';
import { subscribeTasks } from '@/services/data/tasks';
import { currentShift } from '@/lib/shifts';
import { friendlyError } from '@/lib/errors';
import { when } from '@/lib/utils';
import type { Handover, Incident, Task } from '@/types/domain';

export default function LivePage() {
  const { org, shifts, teams } = useOrg();
  const scope = useScope();
  const shift = currentShift(shifts);
  const teamF = scope.teamId ? { teamId: scope.teamId } : {};
  const hand = useSubscription<Handover[]>((cb, err) => subscribeRecentHandovers(org.id, 30, cb, err), [org.id], []);
  const incs = useSubscription<Incident[]>((cb, err) => subscribeIncidents(org.id, { ...teamF, openOnly: true }, 50, cb, err), [org.id, scope.teamId], []);
  const tasks = useSubscription<Task[]>((cb, err) => subscribeTasks(org.id, { ...teamF, openOnly: true }, 100, cb, err), [org.id, scope.teamId], []);

  // Most recent handover per team = the briefing the incoming shift needs.
  const briefings = useMemo(() => {
    const seen = new Map<string, Handover>();
    for (const h of hand.data) if (!seen.has(h.teamId)) seen.set(h.teamId, h);
    return [...seen.values()].filter((h) => (scope.teamId ? h.teamId === scope.teamId : true));
  }, [hand.data, scope.teamId]);

  return (
    <div className="space-y-8">
      <div><h1 className="flex items-center gap-2 text-2xl font-bold"><Radio className="size-6 text-caramel" aria-hidden />Live operations</h1>
        <p className="text-muted">{shift ? `${shift.name} shift is running (${String(shift.startHour).padStart(2, '0')}:00–${String(shift.endHour).padStart(2, '0')}:00).` : 'No shift is configured for the current hour.'} Updates appear as they’re saved.</p></div>

      <Section title="Briefing for the incoming shift">
        {hand.error ? <ErrorState body={friendlyError(hand.error)} /> : hand.loading ? <ListSkeleton rows={2} /> : briefings.length === 0 ? <EmptyState icon={Radio} title="No handovers to brief from" body="Once a shift hands over, its latest note shows here for each team." /> : (
          <div className="grid gap-4 md:grid-cols-2">
            {briefings.map((h) => (
              <Panel key={h.id} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{h.teamName}</h3><HandoverStatusBadge value={h.status} /><span className="text-xs text-subtle">{h.shiftName} · {when(h.occurredAt)}</span></div>
                <p className="text-sm">{h.summary}</p>
                {h.unresolvedItems.length ? <div><p className="text-xs font-semibold text-warning">Still open</p><ul className="list-disc pl-5 text-sm">{h.unresolvedItems.map((u, i) => <li key={i}>{u.description}</li>)}</ul></div> : <Badge tone="success">Nothing left open</Badge>}
                {h.nextShiftInstructions.length ? <div><p className="flex items-center gap-1 text-xs font-semibold text-muted"><ArrowRightCircle className="size-3.5" aria-hidden />Instructions</p><ul className="list-disc pl-5 text-sm">{h.nextShiftInstructions.map((u, i) => <li key={i}>{u}</li>)}</ul></div> : null}
                <Link to={`/handovers/${h.id}`} className="text-sm font-semibold underline underline-offset-4">Open handover</Link>
              </Panel>))}
          </div>)}
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Active incidents">
          {incs.error ? <ErrorState body={friendlyError(incs.error)} /> : incs.loading ? <ListSkeleton rows={2} /> : incs.data.length === 0 ? <p className="text-sm text-muted">No open incidents.</p> : (
            <ul className="divide-y divide-line">{incs.data.map((i) => <li key={i.id}><Link to={`/incidents/${i.id}`} className="block space-y-1 py-3"><span className="font-medium">{i.title}</span><span className="flex flex-wrap items-center gap-2 text-xs text-muted"><IncidentStatusBadge value={i.status} /><PriorityBadge value={i.severity} />{i.assigneeName ? `Owner: ${i.assigneeName}` : 'No owner yet'}</span></Link></li>)}</ul>)}
        </Section>
        <Section title="Open tasks by team">
          {tasks.loading ? <ListSkeleton rows={2} /> : tasks.data.length === 0 ? <p className="text-sm text-muted">No outstanding tasks.</p> : (
            <ul className="space-y-2">{teams.map((t) => { const n = tasks.data.filter((x) => x.teamId === t.id); if (!n.length) return null; return <li key={t.id} className="flex items-center justify-between rounded-2xl bg-sunken-soft px-4 py-3 text-sm"><span className="font-medium">{t.name}</span><span className="tabular-nums">{n.length} open · {n.filter((x) => x.status === 'blocked').length} blocked</span></li>; })}</ul>)}
        </Section>
      </div>
      <Alert tone="info">Live data comes from Firestore listeners. If you go offline, you’ll see the last data your device received.</Alert>
    </div>
  );
}
