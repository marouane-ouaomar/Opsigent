import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, KeyRound, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input } from '@/components/ui/form';
import { Alert } from '@/components/ui/feedback';
import { Logo } from '@/components/layout/Logo';
import { useAuth } from '@/app/AuthProvider';
import { useOrgContext } from '@/app/OrgProvider';
import { createOrganization, joinOrganization, setOrgCloudPolicy, setOwnTeam } from '@/services/data/org';
import { seedDemoWorkspace } from '@/services/data/demoSeed';
import { createOrgSchema, joinOrgSchema, type CreateOrgValues, type JoinOrgValues } from '@/schemas/forms';
import { friendlyError } from '@/lib/errors';
import { cn } from '@/lib/utils';

type Path = 'create' | 'join' | 'demo';

export default function OnboardingPage() {
  const { status, teams, member, refresh } = useOrgContext();
  if (status === 'needs-team' && member) return <TeamStep orgId={member.organizationId} uid={member.uid} teams={teams ?? []} onDone={refresh} />;
  return <OrgStep onDone={refresh} />;
}

function Frame({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-5 py-10">
      <Logo />
      <div><h1 className="text-2xl font-bold">{title}</h1><p className="mt-1 text-muted">{subtitle}</p></div>
      {children}
    </main>
  );
}

function OrgStep({ onDone }: { onDone: () => Promise<void> }) {
  const { user } = useAuth();
  const [path, setPath] = useState<Path>('demo');
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [allowCloud, setAllowCloud] = useState(true);
  const createForm = useForm<CreateOrgValues>({ resolver: zodResolver(createOrgSchema), defaultValues: { orgName: path === 'demo' ? 'Northstar Manufacturing' : '', displayName: user?.displayName ?? '' } });
  const joinForm = useForm<JoinOrgValues>({ resolver: zodResolver(joinOrgSchema), defaultValues: { displayName: user?.displayName ?? '' } });
  if (!user?.email) return null;
  const email = user.email;

  const options: { id: Path; icon: typeof Sparkles; title: string; body: string }[] = [
    { id: 'demo', icon: Sparkles, title: 'Try the demo workspace', body: 'Creates “Northstar Manufacturing” with synthetic shifts, handovers and incidents. You become its administrator.' },
    { id: 'create', icon: Building2, title: 'Create an organization', body: 'Start empty. You become the administrator and get a code to invite your team.' },
    { id: 'join', icon: KeyRound, title: 'Join with a code', body: 'Your administrator gave you a join code. You’ll join as a worker.' },
  ];

  const runCreate = createForm.handleSubmit(async (v) => {
    setError(null);
    const demo = path === 'demo';
    try {
      setProgress('Creating your workspace…');
      const orgId = await createOrganization({ uid: user.uid, email, orgName: demo ? 'Northstar Manufacturing' : v.orgName, displayName: v.displayName, isDemo: demo });
      if (demo) {
        await seedDemoWorkspace(orgId, { uid: user.uid, name: v.displayName }, setProgress);
        if (allowCloud) await setOrgCloudPolicy(orgId, true);
      }
      await onDone();
    } catch (e) { setError(friendlyError(e)); setProgress(null); }
  });
  const runJoin = joinForm.handleSubmit(async (v) => {
    setError(null);
    try { await joinOrganization({ uid: user.uid, email, displayName: v.displayName, joinCode: v.joinCode }); await onDone(); }
    catch (e) { setError(friendlyError(e)); }
  });

  return (
    <Frame title="Set up your workspace" subtitle="Choose how you’d like to start. You can change your team afterwards.">
      <div role="radiogroup" aria-label="How to start" className="grid gap-3">
        {options.map((o) => (
          <button key={o.id} role="radio" aria-checked={path === o.id} onClick={() => setPath(o.id)}
            className={cn('flex items-start gap-4 rounded-[var(--radius-card)] border p-4 text-left', path === o.id ? 'border-primary bg-sunken' : 'border-line bg-surface hover:bg-sunken-soft')}>
            <o.icon className="mt-0.5 size-6 shrink-0 text-caramel" aria-hidden />
            <span><span className="block font-semibold">{o.title}</span><span className="text-sm text-muted">{o.body}</span></span>
          </button>
        ))}
      </div>

      {path !== 'join' ? (
        <form onSubmit={runCreate} className="space-y-4" noValidate>
          {path === 'create' ? <Field label="Organization name" error={createForm.formState.errors.orgName?.message}>{(f) => <Input {...createForm.register('orgName')} id={f.id} aria-invalid={f.invalid} aria-describedby={f.describedBy} autoComplete="organization" />}</Field> : null}
          <Field label="Your name" error={createForm.formState.errors.displayName?.message}>{(f) => <Input {...createForm.register('displayName')} id={f.id} aria-invalid={f.invalid} aria-describedby={f.describedBy} autoComplete="name" />}</Field>
          {path === 'demo' ? <Checkbox checked={allowCloud} onChange={(e) => setAllowCloud(e.target.checked)} label="Allow cloud AI for this demo organization (each person must still consent individually)" /> : null}
          {error ? <Alert tone="danger">{error}</Alert> : null}
          {progress ? <p role="status" className="text-sm text-muted">{progress}</p> : null}
          <Button type="submit" size="lg" className="w-full" loading={!!progress}>{path === 'demo' ? 'Create demo workspace' : 'Create organization'}</Button>
        </form>
      ) : (
        <form onSubmit={runJoin} className="space-y-4" noValidate>
          <Field label="Join code" error={joinForm.formState.errors.joinCode?.message}>{(f) => <Input {...joinForm.register('joinCode')} id={f.id} aria-invalid={f.invalid} aria-describedby={f.describedBy} autoCapitalize="characters" autoComplete="off" className="font-mono uppercase tracking-widest" />}</Field>
          <Field label="Your name" error={joinForm.formState.errors.displayName?.message}>{(f) => <Input {...joinForm.register('displayName')} id={f.id} aria-invalid={f.invalid} aria-describedby={f.describedBy} autoComplete="name" />}</Field>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Button type="submit" size="lg" className="w-full" loading={joinForm.formState.isSubmitting}>Join organization</Button>
        </form>
      )}
    </Frame>
  );
}

function TeamStep({ orgId, uid, teams, onDone }: { orgId: string; uid: string; teams: { id: string; name: string; description: string }[]; onDone: () => Promise<void> }) {
  const [teamId, setTeamId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Frame title="Which team are you on?" subtitle="This sets which handovers, tasks and incidents you see by default. Your role is assigned by an administrator.">
      {teams.length === 0 ? <Alert tone="warning" title="No teams yet">Ask an administrator to add teams in Team settings, then refresh.</Alert> : null}
      <div role="radiogroup" aria-label="Team" className="grid gap-3">
        {teams.map((t) => (
          <button key={t.id} role="radio" aria-checked={teamId === t.id} onClick={() => setTeamId(t.id)}
            className={cn('rounded-[var(--radius-card)] border p-4 text-left', teamId === t.id ? 'border-primary bg-sunken' : 'border-line bg-surface hover:bg-sunken-soft')}>
            <span className="block font-semibold">{t.name}</span><span className="text-sm text-muted">{t.description}</span>
          </button>
        ))}
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex gap-2">
        <Button size="lg" className="flex-1" disabled={!teamId} loading={busy} onClick={async () => { setBusy(true); try { await setOwnTeam(orgId, uid, teamId); await onDone(); } catch (e) { setError(friendlyError(e)); setBusy(false); } }}>Enter Opsigent</Button>
        <Button size="lg" variant="outline" onClick={() => void onDone()}>Refresh</Button>
      </div>
    </Frame>
  );
}
