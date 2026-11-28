import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './AuthProvider';
import { getMember, getUserProfile, loadOrgBundle, type OrgBundle, type UserProfile } from '@/services/data/org';
import type { Member } from '@/types/domain';
import { friendlyError } from '@/lib/errors';

export type OrgStatus = 'loading' | 'needs-onboarding' | 'needs-team' | 'ready' | 'error';

interface OrgCtx extends Partial<OrgBundle> {
  status: OrgStatus;
  error: string | null;
  profile: UserProfile | null;
  member: Member | null;
  refresh(): Promise<void>;
  patchProfile(p: Partial<UserProfile>): void;
}
const Ctx = createContext<OrgCtx | null>(null);

export function OrgProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [status, setStatus] = useState<OrgStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [bundle, setBundle] = useState<OrgBundle | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setStatus('loading'); setError(null);
    try {
      const p = await getUserProfile(user.uid);
      setProfile(p ?? { uid: user.uid, displayName: user.displayName ?? '', email: user.email ?? '', activeOrgId: null, cloudAiConsent: false, aiPreference: 'hybrid' });
      if (!p?.activeOrgId) { setMember(null); setBundle(null); setStatus('needs-onboarding'); return; }
      const m = await getMember(p.activeOrgId, user.uid);
      if (!m) { setMember(null); setBundle(null); setStatus('needs-onboarding'); return; }
      setMember(m);
      setBundle(await loadOrgBundle(p.activeOrgId, true));
      setStatus(m.teamId ? 'ready' : 'needs-team');
    } catch (e) {
      setError(friendlyError(e)); setStatus('error');
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  const patchProfile = useCallback((patch: Partial<UserProfile>) => setProfile((p) => (p ? { ...p, ...patch } : p)), []);
  const value = useMemo<OrgCtx>(() => ({ status, error, profile, member, ...(bundle ?? {}), refresh: load, patchProfile }), [status, error, profile, member, bundle, load, patchProfile]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useOrgContext() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useOrgContext must be used inside OrgProvider');
  return c;
}

/** For screens rendered only when status === 'ready'. */
export function useOrg() {
  const c = useOrgContext();
  if (c.status !== 'ready' || !c.org || !c.member || !c.profile) throw new Error('Organization not ready');
  return { ...c, org: c.org, member: c.member, profile: c.profile, teams: c.teams ?? [], shifts: c.shifts ?? [], assets: c.assets ?? [], members: c.members ?? [] };
}
