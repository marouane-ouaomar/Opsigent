import { Suspense, lazy, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, CheckCircle2, Cloud, Sparkles, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, EmptyState, ErrorState, ListSkeleton, Panel, Section, Skeleton } from '@/components/ui/feedback';
import { Checkbox, Select } from '@/components/ui/form';
import { useToast } from '@/components/ui/toast';
import { CloudConsentDialog } from '@/components/ai/CloudConsentDialog';
import { InferenceBadge } from '@/components/ai/InferenceBadge';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { useOnline } from '@/hooks/useOnline';
import { useRuntimeConfig } from '@/hooks/useRuntimeConfig';
import { useSubscription } from '@/hooks/useSubscription';
import { subscribeRecentHandovers } from '@/services/data/handovers';
import { subscribeTasks } from '@/services/data/tasks';
import { subscribeIncidents } from '@/services/data/incidents';
import { reviewInsight, saveInsight, subscribeInsights } from '@/services/data/insights';
import { generateCrossShiftInsights } from '@/services/ai/insights';
import { AiError } from '@/services/ai/errors';
import { buildInsightFacts, recurringAssets } from '@/lib/aggregate';
import { friendlyError } from '@/lib/errors';
import { label, when } from '@/lib/utils';
import type { Handover, Incident, StoredInsight, Task } from '@/types/domain';

const AssetChart = lazy(() => import('@/components/dashboard/AssetChart'));

const RANGES = [{ d: 1, l: 'Last 24 hours' }, { d: 3, l: 'Last 3 days' }, { d: 7, l: 'Last 7 days' }, { d: 14, l: 'Last 14 days' }];

export default function InsightsPage() {
  const { user } = useAuth();
  const { org, member, teams, profile } = useOrg();
  const cfg = useRuntimeConfig();
  const online = useOnline();
  const toast = useToast();
  const [days, setDays] = useState(7); const [teamId, setTeamId] = useState('');
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);

  const from = useMemo(() => new Date(Date.now() - days * 86400_000), [days]);
  const hand = useSubscription<Handover[]>((cb, err) => subscribeRecentHandovers(org.id, 40, cb, err, { from, ...(teamId ? { teamId } : {}) }), [org.id, from.getTime(), teamId], []);
  const tasks = useSubscription<Task[]>((cb, err) => subscribeTasks(org.id, {}, 200, cb, err), [org.id], []);
  const incs = useSubscription<Incident[]>((cb, err) => subscribeIncidents(org.id, {}, 200, cb, err), [org.id], []);
  const saved = useSubscription<StoredInsight[]>((cb, err) => subscribeInsights(org.id, 10, cb, err), [org.id], []);

  const selected = hand.data.filter((h) => !excluded.has(h.id));
  const liveFacts = useMemo(() => buildInsightFacts(selected, tasks.data, incs.data), [selected, tasks.data, incs.data]);
  const chart = recurringAssets(liveFacts).concat(liveFacts.assets.filter((a) => a.handoverIds.length < 2)).slice(0, 6).map((a) => ({ name: a.asset, value: a.handoverIds.length }));

  const blocked = !cfg.managerInsightsEnabled ? 'Manager insights are turned off for the app.' : !cfg.cloudAiEnabled ? 'Cloud AI is currently turned off for the app.'
    : !org.cloudAiAllowed ? 'An administrator must allow cloud AI for the organization (Settings).' : profile.aiPreference === 'local-only' ? 'You chose local-only processing. Cross-shift analysis runs in the cloud, so switch your preference in Settings to use it.'
    : !online ? 'You’re offline. Cloud analysis needs a connection.' : null;

  const run = async () => {
    setConfirm(false); setBusy(true); setError(null);
    try {
      const facts = buildInsightFacts(selected, tasks.data, incs.data);
      const out = await generateCrossShiftInsights({ handovers: selected, facts, modelId: cfg.cloudModelId, promptVersion: cfg.insightsPromptVersion });
      await saveInsight({ orgId: org.id, actor: { uid: user!.uid, name: member.displayName }, inferenceSource: out.source === 'unknown' ? null : out.source, modelId: out.modelId, promptVersion: out.promptVersion, rangeFrom: from, rangeTo: new Date(), handoverIds: selected.map((h) => h.id), facts, executiveSummary: out.parsed.executiveSummary, items: out.parsed.insights });
      toast(out.parsed.titlesWithInventedIds.length ? `Insights generated. ${out.parsed.titlesWithInventedIds.length} cited unknown records and were corrected.` : 'Insights generated.', 'success');
    } catch (e) { setError(e instanceof AiError ? e.message : friendlyError(e)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-8">
      <div><h1 className="text-2xl font-bold">AI insights</h1><p className="text-muted">Patterns across shifts. Counts are calculated by Opsigent; the AI only words and links them.</p></div>

      <Panel className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1.5 text-sm font-semibold">Period<Select value={days} onChange={(e) => setDays(Number(e.target.value))} className="mt-1.5 w-48">{RANGES.map((r) => <option key={r.d} value={r.d}>{r.l}</option>)}</Select></label>
          <label className="space-y-1.5 text-sm font-semibold">Team<Select value={teamId} onChange={(e) => setTeamId(e.target.value)} className="mt-1.5 w-52"><option value="">All teams</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></label>
        </div>
        {hand.loading ? <Skeleton className="h-20 w-full" /> : hand.error ? <ErrorState body={friendlyError(hand.error)} /> : hand.data.length === 0 ? <p className="text-sm text-muted">No confirmed handovers in this period.</p> : (
          <fieldset className="space-y-1"><legend className="mb-1 text-sm font-semibold">Handovers to analyze ({selected.length} of {hand.data.length})</legend>
            {hand.data.map((h) => <Checkbox key={h.id} checked={!excluded.has(h.id)} onChange={(e) => setExcluded((s) => { const n = new Set(s); if (e.target.checked) n.delete(h.id); else n.add(h.id); return n; })} label={<span>{h.shiftName} · {h.teamName} · {when(h.occurredAt)} — <span className="text-muted">{h.summary.slice(0, 90)}</span></span>} />)}
          </fieldset>)}
        {selected.length > 0 ? (
          <div className="space-y-2"><h3 className="text-sm font-semibold">Calculated from your records</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">{recurringAssets(liveFacts).length ? recurringAssets(liveFacts).map((a) => <li key={a.asset}><strong>{a.asset}</strong> appears in {a.handoverIds.length} handovers across {a.shiftNames.join(', ')} ({a.incidentMentions} incident mention{a.incidentMentions === 1 ? '' : 's'}, {a.unresolvedMentions} unresolved).</li>) : <li>No equipment appears in more than one selected handover.</li>}</ul>
            {chart.length ? <Suspense fallback={<Skeleton className="h-56 w-full" />}><AssetChart data={chart} unit="handovers" /></Suspense> : null}
          </div>) : null}
        {blocked ? <Alert tone="warning" title="Cloud analysis unavailable">{blocked}</Alert> : null}
        {error ? <Alert tone="danger" title="Analysis failed">{error}</Alert> : null}
        <Button onClick={() => setConfirm(true)} loading={busy} disabled={!!blocked || selected.length === 0}><Cloud className="size-4" aria-hidden />Analyze in the cloud</Button>
      </Panel>

      <Section title="Generated insights">
        {saved.error ? <ErrorState body={friendlyError(saved.error)} /> : saved.loading ? <ListSkeleton rows={2} /> : saved.data.length === 0 ? <EmptyState icon={Sparkles} title="No insights yet" body="Select handovers above and run an analysis. Each insight cites the handovers it came from." /> : (
          <div className="space-y-6">{saved.data.map((s) => <InsightCard key={s.id} s={s} onReview={async (st) => { try { await reviewInsight(org.id, s.id, user!.uid, st); toast(st === 'reviewed' ? 'Marked reviewed.' : 'Dismissed.', 'success'); } catch (e) { toast(friendlyError(e), 'danger'); } }} />)}</div>)}
      </Section>

      <CloudConsentDialog open={confirm} scope="insights" count={selected.length} onAgree={run} onCancel={() => setConfirm(false)} />
    </div>
  );
}

function InsightCard({ s, onReview }: { s: StoredInsight; onReview: (st: 'reviewed' | 'dismissed') => void }) {
  return (
    <Panel className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="brand"><Bot className="size-3.5" aria-hidden />AI-generated</Badge><InferenceBadge source={s.inferenceSource ?? 'unknown'} />
        <Badge tone={s.reviewStatus === 'pending' ? 'warning' : s.reviewStatus === 'reviewed' ? 'success' : 'neutral'}>{s.reviewStatus === 'pending' ? 'Awaiting manager review' : label(s.reviewStatus)}</Badge>
        <span className="text-xs text-subtle">Generated {when(s.generatedAt)} by {s.generatedByName} · {s.handoverIds.length} handovers · model {s.modelId}</span>
      </div>
      {s.executiveSummary ? <div><h3 className="text-sm font-semibold">Summary <span className="font-normal text-subtle">(AI-written)</span></h3><p className="mt-1">{s.executiveSummary}</p></div> : null}
      <div><h3 className="text-sm font-semibold">Calculated by Opsigent</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{s.facts.assets.filter((a) => a.handoverIds.length > 1).slice(0, 5).map((a) => <li key={a.asset}><strong>{a.asset}</strong>: {a.handoverIds.length} handovers across {a.shiftNames.join(', ')}</li>)}<li>{s.facts.openTaskCount} open tasks and {s.facts.openIncidentCount} open incidents at the time.</li></ul></div>
      {s.items.map((it, i) => (
        <article key={i} className="space-y-2 border-l-4 border-caramel pl-4">
          <h3 className="font-semibold">{it.title} <Badge className="ml-1">{label(it.kind)}</Badge></h3>
          {it.observedFacts.length ? <div><p className="text-xs font-semibold text-subtle">Observed in the records</p><ul className="list-disc pl-5 text-sm">{it.observedFacts.map((f, k) => <li key={k}>{f}</li>)}</ul></div> : null}
          {it.interpretation ? <div><p className="text-xs font-semibold text-subtle">Suggested interpretation — not verified</p><p className="text-sm italic">{it.interpretation}</p></div> : null}
          <p className="flex flex-wrap items-center gap-2 text-xs text-subtle">Sources: {it.sourceHandoverIds.map((id) => <Link key={id} to={`/handovers/${id}`} className="rounded-full bg-sunken px-2 py-0.5 font-mono font-semibold text-fg hover:underline">{id.slice(0, 6)}</Link>)}</p>
        </article>))}
      {s.items.length === 0 ? <p className="text-sm text-muted">The analysis found no cross-shift pattern in these records.</p> : null}
      {s.reviewStatus === 'pending' ? <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => onReview('reviewed')}><CheckCircle2 className="size-4" aria-hidden />Mark reviewed</Button><Button size="sm" variant="outline" onClick={() => onReview('dismissed')}><XCircle className="size-4" aria-hidden />Dismiss</Button></div> : null}
      <p className="text-xs text-subtle">AI suggestions are not verified facts. Check the linked handovers before acting. Opsigent never recommends restarting, shutting down or repairing equipment.</p>
    </Panel>
  );
}
