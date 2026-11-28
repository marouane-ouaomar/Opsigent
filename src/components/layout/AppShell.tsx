import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, CheckSquare, CloudOff, FileText, Home, LogOut, Menu, Moon, Radio, Settings, Sparkles, Sun, Users, WifiOff, CloudUpload,
} from 'lucide-react';
import { Logo } from './Logo';
import { SyncManager } from './SyncManager';
import { Avatar } from '@/components/ui/feedback';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { useOnline } from '@/hooks/useOnline';
import { useLocalHandovers } from '@/hooks/useLocalHandovers';
import { useRuntimeConfig } from '@/hooks/useRuntimeConfig';
import { isSupervisor } from '@/types/domain';
import { cn, label } from '@/lib/utils';

function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('opsigent.theme', next); } catch { /* storage unavailable */ }
    setTheme(next);
  };
  return { theme, toggle };
}

interface NavItem { to: string; label: string; icon: typeof Home; end?: boolean; managerOnly?: boolean }
const NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: Home, end: true },
  { to: '/live', label: 'Live operations', icon: Radio },
  { to: '/handovers', label: 'Handovers', icon: FileText },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
  { to: '/insights', label: 'AI insights', icon: Sparkles, managerOnly: true },
  { to: '/team', label: 'Team', icon: Users },
  { to: '/settings', label: 'Settings', icon: Settings },
];
const MOBILE_PRIMARY = ['/', '/handovers', '/tasks', '/incidents'];

export function AppShell() {
  const { user, signOut } = useAuth();
  const { member, org } = useOrg();
  const online = useOnline();
  const nav = useNavigate();
  const { theme, toggle } = useTheme();
  const { managerInsightsEnabled } = useRuntimeConfig();
  const local = useLocalHandovers(org.id, user?.uid ?? '');
  const [more, setMore] = useState(false);
  const waiting = local.filter((l) => l.status !== 'draft').length;
  const drafts = local.filter((l) => l.status === 'draft').length;
  const items = NAV.filter((n) => !n.managerOnly || (isSupervisor(member.role) && managerInsightsEnabled));

  const link = (n: NavItem, mobile = false) => (
    <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setMore(false)}
      className={({ isActive }) => cn(
        mobile ? 'flex min-h-12 flex-col items-center justify-center gap-0.5 px-1 text-[0.7rem] font-semibold' : 'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold',
        isActive ? (mobile ? 'text-fg' : 'bg-primary text-on-primary') : 'text-muted hover:text-fg ' + (mobile ? '' : 'hover:bg-sunken-soft'),
      )}>
      {({ isActive }) => (<>
        <n.icon className={cn(mobile ? 'size-6' : 'size-5')} aria-hidden strokeWidth={isActive ? 2.4 : 1.9} />
        <span>{mobile ? n.label.split(' ')[0] : n.label}</span>
      </>)}
    </NavLink>
  );

  const statusChip = (
    <NavLink to="/handovers/drafts" className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm text-muted hover:bg-sunken-soft hover:text-fg">
      {online ? <CloudUpload className="size-5" aria-hidden /> : <CloudOff className="size-5" aria-hidden />}
      <span>{waiting || drafts ? `${waiting} waiting to sync · ${drafts} draft${drafts === 1 ? '' : 's'}` : 'Drafts & sync'}</span>
    </NavLink>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary">Skip to content</a>
      <SyncManager />

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-3 py-5 lg:flex">
        <div className="px-3 pb-5"><Logo /></div>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1 overflow-y-auto">{items.map((n) => link(n))}</nav>
        <div className="space-y-1 border-t border-line pt-3">
          {statusChip}
          <button onClick={toggle} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-muted hover:bg-sunken-soft hover:text-fg">
            {theme === 'dark' ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}{theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <div className="flex items-center gap-3 px-3 py-2">
            <Avatar name={member.displayName} />
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{member.displayName}</p><p className="truncate text-xs text-subtle">{label(member.role)} · {org.name}</p></div>
            <button aria-label="Sign out" onClick={() => void signOut().then(() => nav('/auth'))} className="grid size-10 place-items-center rounded-full text-muted hover:bg-sunken-soft"><LogOut className="size-5" /></button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/95 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
          <Logo />
          <div className="flex items-center gap-1">
            {waiting ? <NavLink to="/handovers/drafts" className="rounded-full bg-warning-bg px-2.5 py-1 text-xs font-semibold text-warning">{waiting} to sync</NavLink> : null}
            <Avatar name={member.displayName} className="size-10" />
          </div>
        </header>

        {!online ? (
          <div role="status" className="flex items-center gap-2 bg-warning-bg px-4 py-2.5 text-sm font-medium text-warning">
            <WifiOff className="size-4 shrink-0" aria-hidden />
            <span>You’re offline. Handovers save as drafts on this device and sync when you reconnect. Data shown may be out of date.</span>
          </div>
        ) : null}

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">
          <Outlet />
        </main>

        {/* Mobile bottom navigation */}
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          {items.filter((n) => MOBILE_PRIMARY.includes(n.to)).map((n) => link(n, true))}
          <button onClick={() => setMore(true)} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold text-muted"><Menu className="size-6" aria-hidden />More</button>
        </nav>
      </div>

      <Dialog open={more} onOpenChange={setMore} title="More" description={`${member.displayName} · ${label(member.role)} · ${org.name}`}
        footer={<Button variant="outline" onClick={() => void signOut().then(() => nav('/auth'))}><LogOut className="size-4" aria-hidden />Sign out</Button>}>
        <div className="grid gap-1">
          {items.filter((n) => !MOBILE_PRIMARY.includes(n.to)).map((n) => link(n))}
          <NavLink to="/handovers/drafts" onClick={() => setMore(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-sunken-soft"><Activity className="size-5" aria-hidden />Drafts &amp; sync ({waiting + drafts})</NavLink>
          <button onClick={toggle} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-sunken-soft">{theme === 'dark' ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
        </div>
      </Dialog>
    </div>
  );
}
