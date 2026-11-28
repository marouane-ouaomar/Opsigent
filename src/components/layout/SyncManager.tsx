import { useEffect, useRef } from 'react';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { useOnline } from '@/hooks/useOnline';
import { useToast } from '@/components/ui/toast';
import { syncPending } from '@/lib/offline/sync';
import { listLocal } from '@/lib/offline/db';

/** Detects connectivity returning and flushes the IndexedDB queue, telling the user what happened. */
export function SyncManager() {
  const { user } = useAuth();
  const { org } = useOrg();
  const online = useOnline();
  const toast = useToast();
  const announced = useRef(false);

  useEffect(() => {
    if (!online || !user) return;
    let alive = true;
    void (async () => {
      const waiting = (await listLocal(org.id, user.uid)).filter((i) => i.status === 'pending' || i.status === 'failed' || i.status === 'syncing');
      if (!waiting.length || !alive) return;
      const r = await syncPending(org.id, user.uid);
      if (!alive) return;
      if (r.synced) toast(`Synced ${r.synced} offline handover${r.synced > 1 ? 's' : ''}.`, 'success');
      if (r.conflicts) toast(`${r.conflicts} handover${r.conflicts > 1 ? 's need' : ' needs'} your review before syncing.`, 'danger');
      if (r.failed) toast(`${r.failed} handover${r.failed > 1 ? 's' : ''} could not sync yet. They are safe on this device.`, 'danger');
    })();
    return () => { alive = false; };
  }, [online, user, org.id, toast]);

  useEffect(() => {
    if (!online && announced.current) toast('You’re offline. New handovers save on this device until you reconnect.', 'info');
    announced.current = true;
  }, [online, toast]);
  return null;
}
