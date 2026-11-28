import { Link } from 'react-router-dom';
import { ChevronRight, CloudUpload, FlaskConical } from 'lucide-react';
import { Avatar } from '@/components/ui/feedback';
import { Badge, HandoverStatusBadge } from '@/components/ui/badge';
import { InferenceBadge } from '@/components/ai/InferenceBadge';
import { when } from '@/lib/utils';
import type { Handover } from '@/types/domain';

export const sourceOf = (h: Handover) => (h.inferenceSource ?? (h.aiAssisted ? 'unknown' : null));

export function HandoverRow({ h, compact }: { h: Handover; compact?: boolean }) {
  return (
    <li>
      <Link to={`/handovers/${h.id}`} className="flex items-start gap-3 py-4 hover:bg-sunken-soft/60 sm:px-2 sm:-mx-2 sm:rounded-xl">
        <Avatar name={h.authorName} className="mt-0.5 size-10" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold">{h.authorName}</span>
            <span className="text-sm text-muted">{h.teamName} · {h.shiftName} shift{h.assetName ? ` · ${h.assetName}` : ''}</span>
          </div>
          <p className={compact ? 'line-clamp-1 text-sm text-muted' : 'line-clamp-2 text-sm text-muted'}>{h.summary || h.rawNote}</p>
          <div className="flex flex-wrap items-center gap-2">
            <HandoverStatusBadge value={h.status} />
            {h.unresolvedItems.length ? <Badge tone="warning">{h.unresolvedItems.length} open</Badge> : null}
            {!compact ? <InferenceBadge source={sourceOf(h)} /> : null}
            {h.syncedFromOffline ? <Badge title="Written offline, then synchronized"><CloudUpload className="size-3.5" aria-hidden />Synced from offline</Badge> : null}
            {h.isSyntheticSeed ? <Badge title="Synthetic demo data"><FlaskConical className="size-3.5" aria-hidden />Demo</Badge> : null}
            <span className="text-xs text-subtle">{when(h.occurredAt)}</span>
          </div>
        </div>
        <ChevronRight className="mt-2 size-5 shrink-0 text-subtle" aria-hidden />
      </Link>
    </li>
  );
}
