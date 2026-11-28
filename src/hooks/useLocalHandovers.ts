import { useEffect, useState } from 'react';
import { listLocal, subscribeLocal, type LocalHandover } from '@/lib/offline/db';

export function useLocalHandovers(orgId: string, uid: string): LocalHandover[] {
  const [rows, setRows] = useState<LocalHandover[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => void listLocal(orgId, uid).then((r) => alive && setRows(r)).catch(() => undefined);
    load();
    const off = subscribeLocal(load);
    return () => { alive = false; off(); };
  }, [orgId, uid]);
  return rows;
}
