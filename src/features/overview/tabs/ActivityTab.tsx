import { Avatar, ErrorState, ListSkeleton, Section } from '@/components/ui/feedback';
import { useOrg } from '@/app/OrgProvider';
import { useSubscription } from '@/hooks/useSubscription';
import { subscribeActivity } from '@/services/data/activity';
import { friendlyError } from '@/lib/errors';
import { when } from '@/lib/utils';
import type { ActivityEntry } from '@/types/domain';

export default function ActivityTab() {
  const { org, members } = useOrg();
  const feed = useSubscription<ActivityEntry[]>((cb, err) => subscribeActivity(org.id, 15, cb, err), [org.id], []);
  return (
    <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
      <Section title="Recent activity">
        {feed.error ? <ErrorState body={friendlyError(feed.error)} /> : feed.loading ? <ListSkeleton rows={4} /> : feed.data.length === 0 ? <p className="text-sm text-muted">Activity will appear as the team works.</p> : (
          <ul className="space-y-4">{feed.data.map((a) => (
            <li key={a.id} className="flex gap-3"><Avatar name={a.actorName} className="size-9" /><div className="min-w-0 text-sm"><p>{a.summary}</p><p className="text-xs text-subtle">{when(a.createdAt)}</p></div></li>))}</ul>)}
      </Section>
      <Section title="Team">
        <p className="text-sm text-muted">{members.length} member{members.length === 1 ? '' : 's'} in {org.name}.</p>
        <div className="flex flex-wrap gap-2">{members.slice(0, 10).map((m) => <span key={m.uid} className="flex items-center gap-2 rounded-full bg-sunken-soft py-1 pl-1 pr-3 text-xs font-medium"><Avatar name={m.displayName} className="size-7 text-[0.6rem]" />{m.displayName.split(' ')[0]}</span>)}</div>
      </Section>
    </div>
  );
}
