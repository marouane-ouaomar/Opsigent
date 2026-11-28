import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/components/ui/button';

/** Service worker lifecycle: tells the user when a new version of the app shell is ready. */
export function UpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div role="status" className="fixed inset-x-4 bottom-24 z-[65] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-pop lg:bottom-6 lg:left-auto lg:right-6">
      <p className="flex-1 text-sm">A new version of Opsigent is ready.</p>
      <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>Later</Button>
      <Button size="sm" onClick={() => void updateServiceWorker(true)}>Reload</Button>
    </div>
  );
}
