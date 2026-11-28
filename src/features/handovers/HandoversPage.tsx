import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Plus, Search } from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/form';
import { HandoverRow } from '@/components/handovers/HandoverRow';
import { useOrg } from '@/app/OrgProvider';
import { fetchHandoverPage, type HandoverFilters } from '@/services/data/handovers';
import { friendlyError } from '@/lib/errors';
import type { Handover, HandoverStatus } from '@/types/domain';

const PAGE = 15;

export default function HandoversPage() {
  const { org, teams, shifts } = useOrg();
  const [teamId, setTeamId] = useState(''); const [shiftId, setShiftId] = useState(''); const [status, setStatus] = useState<HandoverStatus | ''>('');
  const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [search, setSearch] = useState('');
  const [rows, setRows] = useState<Handover[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true); const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filters = useMemo<HandoverFilters>(() => ({
    ...(teamId ? { teamId } : {}), ...(shiftId ? { shiftId } : {}), ...(status ? { status } : {}),
    ...(from ? { from: new Date(`${from}T00:00:00`) } : {}), ...(to ? { to: new Date(`${to}T23:59:59`) } : {}),
  }), [teamId, shiftId, status, from, to]);

  const load = useCallback(async (reset: boolean, after: QueryDocumentSnapshot<DocumentData> | null) => {
    if (reset) setLoading(true); else setMore(true);
    setError(null);
    try {
      const p = await fetchHandoverPage(org.id, filters, PAGE, after);
      setRows((r) => (reset ? p.rows : [...r, ...p.rows])); setCursor(p.cursor); setHasMore(p.hasMore);
    } catch (e) { setError(friendlyError(e)); } finally { setLoading(false); setMore(false); }
  }, [org.id, filters]);
  useEffect(() => { void load(true, null); }, [load]);

  // Text search runs over the loaded page(s): Firestore has no built-in full-text search.
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? rows.filter((h) => [h.summary, h.rawNote, h.authorName, h.assetName ?? ''].join(' ').toLowerCase().includes(q)) : rows;
  }, [rows, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Handovers</h1><p className="text-muted">Everything each shift passed on.</p></div>
        <div className="flex gap-2"><Link to="/handovers/drafts" className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-sm font-semibold hover:bg-sunken-soft">Drafts &amp; sync</Link>
          <Link to="/handovers/new" className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary"><Plus className="size-4" aria-hidden />New handover</Link>
        </div>
      </div>

      <form role="search" aria-label="Filter handovers" onSubmit={(e) => e.preventDefault()} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative sm:col-span-2"><Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-subtle" aria-hidden /><Input aria-label="Search loaded handovers" placeholder="Search notes, people, equipment" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" /></div>
        <Select aria-label="Team" value={teamId} onChange={(e) => setTeamId(e.target.value)}><option value="">All teams</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
        <Select aria-label="Shift" value={shiftId} onChange={(e) => setShiftId(e.target.value)}><option value="">All shifts</option>{shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as HandoverStatus | '')}><option value="">Any status</option><option value="open">Open items</option><option value="reviewed">Reviewed</option><option value="clear">All clear</option></Select>
        <div className="grid grid-cols-2 gap-2"><Input aria-label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><Input aria-label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </form>

      {error ? <ErrorState body={error} onRetry={() => void load(true, null)} /> : loading ? <ListSkeleton rows={6} /> : visible.length === 0 ? (
        <EmptyState icon={FileText} title={rows.length ? 'No matches on this page' : 'No handovers yet'} body={rows.length ? 'Try a different search, or load more.' : 'Write the first handover so the next shift knows what happened.'} action={<Link to="/handovers/new" className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-on-primary">New handover</Link>} />
      ) : (
        <ul className="divide-y divide-line">{visible.map((h) => <HandoverRow key={h.id} h={h} />)}</ul>
      )}
      {hasMore && !loading ? <div className="flex justify-center"><Button variant="outline" loading={more} onClick={() => void load(false, cursor)}>Load more</Button></div> : null}
    </div>
  );
}
