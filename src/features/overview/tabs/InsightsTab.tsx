import { Suspense, lazy, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ListSkeleton, Section, Skeleton } from '@/components/ui/feedback';
import { InferenceBadge } from '@/components/ai/InferenceBadge';
import { useOrg } from '@/app/OrgProvider';
import { useSubscription } from '@/hooks/useSubscription';
import { subscribeInsights } from '@/services/data/insights';
import { ago } from '@/lib/utils';
import type { StoredInsight } from '@/types/domain';
import type { SharedData } from './types';

const AssetChart = lazy(() => import('@/components/dashboard/AssetChart'));

/** Managers only. Latest AI-generated insight (clearly labelled) and where open work is concentrated. */
export default function InsightsTab({ tasks, incidents }: SharedData) {
  const { org } = useOrg();
  const latest = useSubscription<StoredInsight[]>((cb, err) => subscribeInsights(org.id, 1, cb, err), [org.id], []);
  const byTeam = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tasks) m.set(t.teamName, (m.get(t.teamName) ?? 0) + 1);
    for (const i of incidents) m.set(i.teamName, (m.get(i.teamName) ?? 0) + 1);
    return [...m].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 6);
  }, [tasks, incidents]);
  const s = latest.data[0];

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <Section title="Latest AI insight" action={<Link to="/insights" className="text-sm font-semibold underline underline-offset-4">Open insights</Link>}>
        {latest.loading ? <ListSkeleton rows={2} /> : !s ? <p className="rounded-2xl bg-sunken-soft p-4 text-sm text-muted">No analysis yet. Run one from AI insights to spot recurring problems across shifts.</p> : (
          <div className="space-y-3 rounded-2xl bg-sunken-soft p-4">
            <div className="flex flex-wrap items-center gap-2"><Badge tone="brand"><Sparkles className="size-3.5" aria-hidden />AI-generated</Badge><InferenceBadge source={s.inferenceSource ?? 'unknown'} /><span className="text-xs text-subtle">{ago(s.generatedAt)}</span></div>
            {s.items.length === 0 ? <p className="text-sm text-muted">No cross-shift pattern found.</p> : <ul className="space-y-2">{s.items.slice(0, 3).map((it, i) => <li key={i} className="text-sm"><strong>{it.title}</strong> <span className="text-subtle">· {it.sourceHandoverIds.length} source handover{it.sourceHandoverIds.length === 1 ? '' : 's'}</span></li>)}</ul>}
            <p className="text-xs text-subtle">Suggestions, not verified facts. Check the linked handovers.</p>
          </div>)}
      </Section>
      <Section title="Open work by team">
        {byTeam.length === 0 ? <p className="text-sm text-muted">No open work.</p> : <Suspense fallback={<Skeleton className="h-56 w-full" />}><AssetChart data={byTeam} unit="open items" /></Suspense>}
      </Section>
    </div>
  );
}
