import { useState } from 'react';
import { Copy, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, Panel, Section } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/form';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { addAsset, addTeam, setMemberRole } from '@/services/data/org';
import { friendlyError } from '@/lib/errors';
import { label } from '@/lib/utils';
import { isAdmin, isSupervisor, type Role } from '@/types/domain';

export default function TeamPage() {
  const { user } = useAuth();
  const { org, member, members, teams, assets, refresh } = useOrg();
  const toast = useToast();
  const [teamName, setTeamName] = useState(''); const [assetName, setAssetName] = useState(''); const [assetTeam, setAssetTeam] = useState('');
  const admin = isAdmin(member.role);
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast(ok, 'success'); await refresh(); } catch (e) { toast(friendlyError(e), 'danger'); } };

  return (
    <div className="space-y-8">
      <div><h1 className="text-2xl font-bold">Team</h1><p className="text-muted">People, teams and equipment in {org.name}.</p></div>

      {admin && org.joinCode ? (
        <Panel className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm font-semibold">Join code</p><p className="text-sm text-muted">Share it with people you want to invite. They join as workers; you assign roles.</p></div>
          <div className="flex items-center gap-2"><code className="rounded-xl bg-sunken px-4 py-2 font-mono text-lg font-bold tracking-widest">{org.joinCode}</code>
            <Button size="icon" variant="outline" aria-label="Copy join code" onClick={() => void navigator.clipboard.writeText(org.joinCode ?? '').then(() => toast('Join code copied.', 'success'), () => toast('Copy failed. Select the code manually.', 'danger'))}><Copy className="size-4" aria-hidden /></Button></div>
        </Panel>) : null}

      <Section title={`People (${members.length})`}>
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <li key={m.uid} className="flex flex-wrap items-center gap-3 py-3">
              <Avatar name={m.displayName} className="size-10" />
              <div className="min-w-0 flex-1"><p className="font-semibold">{m.displayName}{m.uid === user?.uid ? <span className="ml-2 text-xs text-subtle">(you)</span> : null}</p><p className="text-sm text-muted">{teams.find((t) => t.id === m.teamId)?.name ?? 'No team yet'}</p></div>
              {admin && m.uid !== user?.uid ? (
                <Select aria-label={`Role for ${m.displayName}`} value={m.role} className="w-40" onChange={(e) => void run(() => setMemberRole(org.id, m.uid, e.target.value as Role), `${m.displayName} is now ${e.target.value}.`)}>
                  <option value="worker">Worker</option><option value="supervisor">Supervisor</option><option value="admin">Admin</option></Select>
              ) : <Badge tone={m.role === 'admin' ? 'brand' : m.role === 'supervisor' ? 'info' : 'neutral'}>{label(m.role)}</Badge>}
            </li>))}
        </ul>
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Teams">
          <ul className="space-y-2">{teams.map((t) => <li key={t.id} className="rounded-2xl bg-sunken-soft px-4 py-3"><p className="font-medium">{t.name}</p><p className="text-sm text-muted">{t.description}</p></li>)}</ul>
          {admin ? <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (teamName.trim()) void run(async () => { await addTeam(org.id, user!.uid, teamName.trim()); setTeamName(''); }, 'Team added.'); }}><Input aria-label="New team name" placeholder="New team name" value={teamName} onChange={(e) => setTeamName(e.target.value)} /><Button type="submit" variant="outline"><Plus className="size-4" aria-hidden />Add</Button></form> : null}
        </Section>
        <Section title="Equipment and areas">
          <ul className="space-y-2">{assets.map((a) => <li key={a.id} className="rounded-2xl bg-sunken-soft px-4 py-3"><p className="font-medium">{a.name}</p><p className="text-sm text-muted">{a.area}{a.teamId ? ` · ${teams.find((t) => t.id === a.teamId)?.name ?? ''}` : ''}</p></li>)}</ul>
          {isSupervisor(member.role) ? <form className="grid gap-2 sm:grid-cols-[1fr_10rem_auto]" onSubmit={(e) => { e.preventDefault(); if (assetName.trim()) void run(async () => { await addAsset(org.id, user!.uid, assetName.trim(), '', assetTeam || null); setAssetName(''); }, 'Equipment added.'); }}><Input aria-label="New equipment name" placeholder="New equipment" value={assetName} onChange={(e) => setAssetName(e.target.value)} /><Select aria-label="Team for equipment" value={assetTeam} onChange={(e) => setAssetTeam(e.target.value)}><option value="">Any team</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select><Button type="submit" variant="outline"><Plus className="size-4" aria-hidden />Add</Button></form> : null}
        </Section>
      </div>
    </div>
  );
}
