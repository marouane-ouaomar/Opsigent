import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, Panel, Section } from '@/components/ui/feedback';
import { Field, Input } from '@/components/ui/form';
import { Toggle } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { DeviceModelSetup } from '@/components/ai/DeviceModelSetup';
import { CloudConsentDialog } from '@/components/ai/CloudConsentDialog';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { useAiPolicy } from '@/hooks/useAiPolicy';
import { getAppCheckStatus } from '@/firebase/app-check';
import { saveUserSettings, setOrgCloudPolicy } from '@/services/data/org';
import { friendlyError } from '@/lib/errors';
import { label } from '@/lib/utils';
import { isAdmin } from '@/types/domain';

interface InstallEvent extends Event { prompt(): Promise<void> }

export default function SettingsPage() {
  const { user, signOut } = useAuth();
  const { org, member, profile, patchProfile, refresh } = useOrg();
  const policy = useAiPolicy();
  const toast = useToast();
  const nav = useNavigate();
  const [name, setName] = useState(profile.displayName || member.displayName);
  const [consentOpen, setConsentOpen] = useState(false);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const appCheck = getAppCheckStatus();
  useEffect(() => { const h = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); }; window.addEventListener('beforeinstallprompt', h); return () => window.removeEventListener('beforeinstallprompt', h); }, []);

  const save = async (patch: Parameters<typeof saveUserSettings>[1], ok: string) => { try { await saveUserSettings(user!.uid, patch); patchProfile(patch); toast(ok, 'success'); } catch (e) { toast(friendlyError(e), 'danger'); } };

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div><h1 className="text-2xl font-bold">Settings</h1><p className="text-muted">{member.displayName} · {label(member.role)} · {org.name}</p></div>

      <Section title="AI and privacy">
        <Panel className="divide-y divide-line !p-0">
          <div className="px-5 py-2"><Toggle label="Processing preference: local only" description="Never send notes to the cloud. Handover extraction runs only if on-device AI is available." checked={profile.aiPreference === 'local-only'} onChange={(v) => void save({ aiPreference: v ? 'local-only' : 'hybrid' }, v ? 'Local-only mode on.' : 'Hybrid mode on.')} /></div>
          <div className="px-5 py-2"><Toggle label="Allow cloud fallback and cloud analysis" description={profile.cloudAiConsent ? 'You agreed to send note text through Firebase AI Logic when on-device AI isn’t available.' : 'Off. Your notes stay on this device.'}
            checked={profile.cloudAiConsent} disabled={!org.cloudAiAllowed} onChange={(v) => (v ? setConsentOpen(true) : void save({ cloudAiConsent: false }, 'Cloud processing withdrawn.'))} /></div>
          {isAdmin(member.role) ? <div className="px-5 py-2"><Toggle label="Organization policy: allow cloud AI" description="When off, nobody in the organization can use cloud AI, regardless of personal consent." checked={org.cloudAiAllowed} onChange={(v) => void setOrgCloudPolicy(org.id, v).then(() => { toast('Organization policy updated.', 'success'); return refresh(); }).catch((e) => toast(friendlyError(e), 'danger'))} /></div> : !org.cloudAiAllowed ? <p className="px-5 py-4 text-sm text-muted">Your administrator has not allowed cloud AI.</p> : null}
        </Panel>
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-subtle">App Check</dt><dd><Badge tone={appCheck.state === 'active' ? 'success' : appCheck.state === 'debug' ? 'warning' : 'danger'}>{appCheck.state === 'active' ? 'Active' : appCheck.state === 'debug' ? 'Debug provider (development)' : label(appCheck.state)}</Badge></dd></div>
          <div><dt className="text-subtle">Cloud model</dt><dd className="font-mono">{policy.cfg.cloudModelId}</dd></div>
          <div><dt className="text-subtle">Extraction prompt</dt><dd className="font-mono">{policy.cfg.extractionPromptVersion}</dd></div>
          <div><dt className="text-subtle">Current handover route</dt><dd>{policy.extraction.allowed ? (policy.extraction.cloudFallbackPermitted ? 'On-device first, cloud fallback allowed' : 'On-device only') : 'AI off'}</dd></div>
        </dl>
        {policy.cloudBlockedReason ? <p className="text-sm text-muted">{policy.cloudBlockedReason}</p> : null}
        <Panel><DeviceModelSetup /></Panel>
      </Section>

      <Section title="Offline and install">
        <Panel className="space-y-3 text-sm">
          <p><strong>Works offline:</strong> opening the app, writing and editing handover drafts, saving them to sync later.</p>
          <p><strong>Needs a connection:</strong> live data from Firestore (you’ll see what your device last received), syncing, and cloud AI.</p>
          <p><strong>On-device AI:</strong> available only in desktop Chrome 139+ on a compatible computer. Phones and tablets use cloud AI (if allowed) or manual entry.</p>
          {install ? <Button onClick={() => void install.prompt().then(() => setInstall(null))}><Download className="size-4" aria-hidden />Install Opsigent</Button> : <p className="text-subtle">Install is offered by your browser when available (Chrome: address bar or menu).</p>}
        </Panel>
      </Section>

      <Section title="Profile">
        <form className="flex max-w-md items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim().length > 1) void save({ displayName: name.trim() }, 'Name saved on your profile.'); }}>
          <div className="flex-1"><Field label="Display name" hint="Your organization name for you is set by your administrator.">{(f) => <Input id={f.id} value={name} onChange={(e) => setName(e.target.value)} />}</Field></div><Button type="submit" variant="outline">Save</Button>
        </form>
        <Button variant="outline" onClick={() => void signOut().then(() => nav('/auth'))}><LogOut className="size-4" aria-hidden />Sign out</Button>
      </Section>
      <Alert tone="info">Synthetic demo data is labelled “Demo”. Don’t enter real personal or confidential information in the demo workspace.</Alert>
      <CloudConsentDialog open={consentOpen} scope="extraction" onCancel={() => setConsentOpen(false)} onAgree={async () => { await save({ cloudAiConsent: true }, 'Cloud processing allowed.'); setConsentOpen(false); }} />
    </div>
  );
}
