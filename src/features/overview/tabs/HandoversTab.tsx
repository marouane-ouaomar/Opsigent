import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck } from 'lucide-react';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { HandoverRow } from '@/components/handovers/HandoverRow';
import { useOrg } from '@/app/OrgProvider';
import { useSubscription } from '@/hooks/useSubscription';
import { countHandovers, subscribeRecentHandovers } from '@/services/data/handovers';
import { friendlyError } from '@/lib/errors';
import type { Handover } from '@/types/domain';

export default function HandoversTab() {
  const { org } = useOrg();
  const list = useSubscription<Handover[]>((cb, err) => subscribeRecentHandovers(org.id, 8, cb, err), [org.id], []);
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => { void countHandovers(org.id).then(setTotal); }, [org.id, list.data.length]);

  if (list.error) return <ErrorState body={friendlyError(list.error)} />;
  if (list.loading) return <ListSkeleton rows={4} />;
  if (list.data.length === 0) return <EmptyState icon={ClipboardCheck} title="No handovers yet" body="The first handover will appear here for the next shift." action={<Link to="/handovers/new" className="font-semibold underline">Write one</Link>} />;
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">Latest {list.data.length}{total ? ` of ${total} recorded` : ''}.</p>
      <ul className="divide-y divide-line">{list.data.map((h) => <HandoverRow key={h.id} h={h} />)}</ul>
      <Link to="/handovers" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Search and filter all handovers</Link>
    </div>
  );
}
