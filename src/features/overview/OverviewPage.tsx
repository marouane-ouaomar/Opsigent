import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as Tabs from '@radix-ui/react-tabs';
import { AlertTriangle, CheckCircle2, ChevronRight, Plus, ShieldAlert } from 'lucide-react';
import { useOrg } from '@/app/OrgProvider';
import { useScope } from '@/hooks/useScope';
import { useSubscription } from '@/hooks/useSubscription';
import { useRuntimeConfig } from '@/hooks/useRuntimeConfig';
import { subscribeRecentHandovers } from '@/services/data/handovers';
import { subscribeTasks } from '@/services/data/tasks';
import { subscribeIncidents } from '@/services/data/incidents';
import { currentShift } from '@/lib/shifts';
import { cn } from '@/lib/utils';
import type { Handover, Incident, Task } from '@/types/domain';
import SummaryTab from './tabs/SummaryTab';
import HandoversTab from './tabs/HandoversTab';
import WorkTab from './tabs/WorkTab';
import ActivityTab from './tabs/ActivityTab';
import InsightsTab from './tabs/InsightsTab';

type TabId = 'summary' | 'handovers' | 'work' | 'activity' | 'insights';

function Stat({ value, label, tone, to }: { value: number | string; label: string; tone?: 'danger' | 'warning'; to: string }) {
  return (
    <Link to={to} className="flex min-h-[5.5rem] flex-col justify-between rounded-[var(--radius-card)] bg-sunken-soft p-3.5 hover:bg-sunken sm:p-4">
      <span className={cn('text-3xl font-bold tabular-nums leading-none', tone === 'danger' && 'text-danger', tone === 'warning' && 'text-warning')}>{value}</span>
      <span className="mt-2 text-xs leading-snug text-muted sm:text-sm">{label}</span>
    </Link>
  );
}

export default function OverviewPage() {
  const { org, member, shifts } = useOrg();
  const scope = useScope();
  const cfg = useRuntimeConfig();
  const [params, setParams] = useSearchParams();
  const [alertsOpen, setAlertsOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const [moreTabs, setMoreTabs] = useState(false);
  const measure = useCallback(() => { const el = scroller.current; if (el) setMoreTabs(el.scrollLeft + el.clientWidth < el.scrollWidth - 4); }, []);
  const teamF = scope.teamId ? { teamId: scope.teamId } : {};

  // Only what the always-visible header needs is subscribed here; each tab subscribes to its own extra data when opened.
  const openHandovers = useSubscription<Handover[]>((cb, err) => subscribeRecentHandovers(org.id, 30, cb, err, { status: 'open' }), [org.id], []);
  const tasks = useSubscription<Task[]>((cb, err) => subscribeTasks(org.id, { ...teamF, openOnly: true }, 100, cb, err), [org.id, scope.teamId], []);
  const incs = useSubscription<Incident[]>((cb, err) => subscribeIncidents(org.id, { ...teamF, openOnly: true }, 100, cb, err), [org.id, scope.teamId], []);

  const shift = currentShift(shifts);
  const openItems = openHandovers.data.reduce((n, h) => n + h.unresolvedItems.length, 0);
  const clear = !openItems && !incs.data.length;
  const loadingHero = openHandovers.loading || incs.loading;
  const showInsights = scope.manager && cfg.managerInsightsEnabled;

  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: 'summary', label: 'Summary' },
    { id: 'handovers', label: 'Handovers' },
    { id: 'work', label: 'Work', count: tasks.data.length + incs.data.length || undefined },
    { id: 'activity', label: 'Activity' },
    ...(showInsights ? [{ id: 'insights' as const, label: 'Insights' }] : []),
  ];
  const raw = params.get('tab') as TabId | null;
  const tab: TabId = tabs.some((t) => t.id === raw) ? (raw as TabId) : 'summary';
  const setTab = (v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v === 'summary') n.delete('tab'); else n.set('tab', v); return n; }, { replace: true });

  const alerts = useMemo(() => {
    const a: { key: string; text: string; to: string; tone: 'danger' | 'warning' }[] = [];
    for (const i of incs.data) if (i.safetyRelated) a.push({ key: `s${i.id}`, text: `Safety-flagged: ${i.title} — needs human assessment`, to: `/incidents/${i.id}`, tone: 'danger' });
    for (const i of incs.data) if (!i.safetyRelated && i.severity === 'high') a.push({ key: `h${i.id}`, text: `High-severity incident: ${i.title}`, to: `/incidents/${i.id}`, tone: 'warning' });
    for (const t of tasks.data) if (t.status === 'blocked') a.push({ key: `b${t.id}`, text: `Blocked task: ${t.title}`, to: '/tasks', tone: 'warning' });
    for (const t of tasks.data) if (t.dueDate && t.dueDate.getTime() < Date.now()) a.push({ key: `o${t.id}`, text: `Overdue: ${t.title}`, to: '/tasks', tone: 'warning' });
    return a;
  }, [incs.data, tasks.data]);
  const shownAlerts = alertsOpen ? alerts : alerts.slice(0, 1);

  useEffect(() => { measure(); window.addEventListener('resize', measure); return () => window.removeEventListener('resize', measure); }, [measure, tabs.length]);

  const shared = { tasks: tasks.data, incidents: incs.data, tasksLoading: tasks.loading, incidentsLoading: incs.loading };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Hello, {member.displayName.split(' ')[0]}</h1><p className="text-muted">{org.name}{shift ? ` · ${shift.name} shift now` : ''}</p></div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <Link to="/incidents" className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-sunken-soft sm:px-5"><ShieldAlert className="size-4" aria-hidden />Report incident</Link>
          <Link to="/handovers/new" className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-4 text-sm font-semibold text-on-primary sm:px-5"><Plus className="size-4" aria-hidden />New handover</Link>
        </div>
      </div>

      <Link to="/handovers/new" className={cn('flex items-center gap-3 rounded-[var(--radius-card)] p-3.5 sm:gap-4 sm:p-4', clear && !loadingHero ? 'bg-success-bg text-success' : 'bg-sunken text-fg')}>
        <span className={cn('grid size-11 shrink-0 place-items-center rounded-full', clear && !loadingHero ? 'bg-success text-white [html[data-theme=dark]_&]:text-[#10281a]' : 'bg-primary text-on-primary')}><CheckCircle2 className="size-6" aria-hidden /></span>
        <span className="flex-1"><span className="block font-semibold">Shift handover</span><span className="text-sm opacity-90">{loadingHero ? 'Checking what’s open…' : clear ? 'All clear for the next shift.' : `${openItems ? `${openItems} open item${openItems === 1 ? '' : 's'}` : `${incs.data.length} open incident${incs.data.length === 1 ? '' : 's'}`} to pass on.`}</span></span>
        <ChevronRight className="size-5 shrink-0" aria-hidden />
      </Link>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <Stat value={incs.loading ? '…' : incs.data.length} label="Open incidents" tone={incs.data.length ? 'danger' : undefined} to="/incidents" />
        <Stat value={tasks.loading ? '…' : tasks.data.length} label="Outstanding tasks" to="/tasks" />
        <Stat value={openHandovers.loading ? '…' : openItems} label="Unresolved items" tone={openItems ? 'warning' : undefined} to="/?tab=handovers" />
      </div>

      {alerts.length ? (
        <section aria-label="Alerts" className="space-y-2">
          <ul className="space-y-2">{shownAlerts.map((a) => <li key={a.key}><Link to={a.to} className={cn('flex items-center gap-3 rounded-2xl p-3 text-sm font-medium', a.tone === 'danger' ? 'bg-danger-bg text-danger' : 'bg-warning-bg text-warning')}><AlertTriangle className="size-5 shrink-0" aria-hidden />{a.text}</Link></li>)}</ul>
          {alerts.length > 1 ? <button onClick={() => setAlertsOpen((o) => !o)} aria-expanded={alertsOpen} className="min-h-11 text-sm font-semibold underline underline-offset-4">{alertsOpen ? 'Show fewer alerts' : `Show ${alerts.length - 1} more alert${alerts.length - 1 === 1 ? '' : 's'}`}</button> : null}
        </section>) : null}

      <Tabs.Root value={tab} onValueChange={setTab}>
        <div ref={scroller} onScroll={measure} className={cn('-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0', moreTabs && '[mask-image:linear-gradient(to_right,#000_calc(100%-2.75rem),transparent)]')}>
          <Tabs.List aria-label="Overview sections" className="inline-flex min-w-full gap-1 rounded-full bg-sunken p-1 sm:min-w-0">
            {tabs.map((t) => (
              <Tabs.Trigger key={t.id} value={t.id} className="flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[0.8125rem] font-semibold text-muted transition-colors hover:text-fg data-[state=active]:bg-surface data-[state=active]:text-fg data-[state=active]:shadow-card sm:flex-none sm:px-5 sm:text-sm">
                {t.label}{t.count ? <span className="rounded-full bg-primary px-1.5 text-[0.7rem] font-bold leading-5 text-on-primary tabular-nums">{t.count}</span> : null}
              </Tabs.Trigger>))}
          </Tabs.List>
        </div>
        <Tabs.Content value="summary" className="pt-6"><SummaryTab {...shared} /></Tabs.Content>
        <Tabs.Content value="handovers" className="pt-6"><HandoversTab /></Tabs.Content>
        <Tabs.Content value="work" className="pt-6"><WorkTab {...shared} /></Tabs.Content>
        <Tabs.Content value="activity" className="pt-6"><ActivityTab /></Tabs.Content>
        {showInsights ? <Tabs.Content value="insights" className="pt-6"><InsightsTab {...shared} /></Tabs.Content> : null}
      </Tabs.Root>
    </div>
  );
}
