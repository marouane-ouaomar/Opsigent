import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CloudOff, FilePenLine, Save, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, Panel } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { InferenceBadge } from '@/components/ai/InferenceBadge';
import { DeviceModelSetup } from '@/components/ai/DeviceModelSetup';
import { CloudConsentDialog } from '@/components/ai/CloudConsentDialog';
import { ExtractionEditor } from '@/components/handovers/ExtractionEditor';
import { SuggestedActions } from '@/components/handovers/SuggestedActions';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { useAiPolicy } from '@/hooks/useAiPolicy';
import { handoverFormSchema, type HandoverFormValues } from '@/schemas/forms';
import { emptyExtraction, type Extraction, type VerificationFlags } from '@/schemas/extraction';
import { extractHandover, type ReportedSource } from '@/services/ai/extraction';
import { AiError } from '@/services/ai/errors';
import { saveHandover, type NewHandover } from '@/services/data/handovers';
import { saveUserSettings } from '@/services/data/org';
import { DEMO_NOTES } from '@/services/data/demoSeed';
import { getLocal, newClientId, putLocal, deleteLocal, type LocalHandover } from '@/lib/offline/db';
import { currentShift, toLocalInput } from '@/lib/shifts';
import { friendlyError } from '@/lib/errors';

type Stage = 'compose' | 'review' | 'saved';

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  new Promise<T>((res, rej) => { const t = window.setTimeout(() => rej(new Error('timeout')), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });

export default function HandoverNewPage() {
  const { user } = useAuth();
  const { org, member, teams, shifts, assets, profile, patchProfile } = useOrg();
  const policy = useAiPolicy();
  const toast = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const clientId = useRef(params.get('draft') ?? newClientId());

  const [stage, setStage] = useState<Stage>('compose');
  const [extraction, setExtraction] = useState<Extraction>(emptyExtraction());
  const [original, setOriginal] = useState<Extraction | null>(null);
  const [flags, setFlags] = useState<VerificationFlags | null>(null);
  const [source, setSource] = useState<ReportedSource | null>(null);
  const [promptVersion, setPromptVersion] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<AiError | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedOffline, setSavedOffline] = useState(false);
  const [occurredAt, setOccurredAt] = useState(toLocalInput(new Date()));
  const [setupOpen, setSetupOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);

  const form = useForm<HandoverFormValues>({
    resolver: zodResolver(handoverFormSchema) as unknown as Resolver<HandoverFormValues>,
    defaultValues: { teamId: member.teamId ?? '', shiftId: currentShift(shifts)?.id ?? shifts[0]?.id ?? '', assetId: '', rawNote: '' },
  });
  const { register, handleSubmit, getValues, setValue, watch, formState: { errors } } = form;
  const note = watch('rawNote') ?? '';
  const teamId = watch('teamId');
  const teamAssets = useMemo(() => assets.filter((a) => !a.teamId || a.teamId === teamId), [assets, teamId]);

  // Resume a saved local draft (?draft=<id>).
  useEffect(() => {
    const id = params.get('draft');
    if (!id) return;
    void getLocal(id).then((d) => {
      if (!d) return;
      setValue('teamId', d.form.teamId); setValue('shiftId', d.form.shiftId); setValue('assetId', d.form.assetId ?? ''); setValue('rawNote', d.form.rawNote);
      setOccurredAt(toLocalInput(new Date(d.occurredAt)));
      if (d.aiAssisted || d.extraction.summary || d.extraction.incidents.length) { setExtraction(d.extraction); setSource(d.inferenceSource ?? (d.aiAssisted ? 'unknown' : null)); setStage('review'); }
    });
  }, [params, setValue]);

  const route = (() => {
    const e = policy.extraction;
    if (!e.allowed) return { text: 'AI extraction is turned off. You can write the structured fields yourself.', canRun: false };
    if (e.cloudFallbackPermitted) return { text: 'Will try on-device AI first and use cloud AI only if the local model isn’t available.', canRun: true };
    return { text: `On-device only — nothing leaves this device.${policy.online ? '' : ' (Offline)'}`, canRun: true };
  })();
  const consentPrompt = policy.cfg.cloudAiEnabled && org.cloudAiAllowed && !profile.cloudAiConsent && profile.aiPreference === 'hybrid' && policy.online;

  const ctx = (v: HandoverFormValues) => {
    const team = teams.find((t) => t.id === v.teamId); const shift = shifts.find((s) => s.id === v.shiftId); const asset = assets.find((a) => a.id === v.assetId);
    return { team, shift, asset };
  };

  const buildLocal = (status: LocalHandover['status']): LocalHandover | null => {
    const v = getValues(); const { team, shift, asset } = ctx(v);
    if (!team || !shift || !user) return null;
    return {
      id: clientId.current, orgId: org.id, uid: user.uid, authorName: member.displayName, status, createdAt: Date.now(), updatedAt: Date.now(), attempts: 0, lastError: null,
      form: { teamId: team.id, teamName: team.name, shiftId: shift.id, shiftName: shift.name, assetId: asset?.id ?? null, assetName: asset?.name ?? null, rawNote: v.rawNote },
      extraction, aiAssisted: source !== null, inferenceSource: source === 'on_device' || source === 'in_cloud' ? source : null, promptVersion,
      editedAfterAi: !!original && JSON.stringify(original) !== JSON.stringify(extraction), occurredAt: new Date(occurredAt).getTime() || Date.now(),
    };
  };

  const saveDraft = async () => {
    const l = buildLocal('draft');
    if (!l) { toast('Choose a team and shift first.', 'info'); return; }
    await putLocal(l); toast('Draft saved on this device.', 'success');
  };

  const runAi = handleSubmit(async (v) => {
    setAiError(null);
    const e = policy.extraction;
    if (!e.allowed) return;
    if (v.rawNote.length > policy.cfg.maxInputLength) { setAiError(new AiError('unknown', `AI extraction is limited to ${policy.cfg.maxInputLength} characters. Shorten the note or fill the fields in manually.`)); return; }
    const { team, shift, asset } = ctx(v);
    setAiBusy(true);
    try {
      const out = await extractHandover({ note: v.rawNote, teamName: team?.name ?? '', shiftName: shift?.name ?? '', assetName: asset?.name ?? null, mode: e.mode, cloudFallbackPermitted: e.cloudFallbackPermitted, cloudModelId: policy.cfg.cloudModelId, promptVersion: policy.cfg.extractionPromptVersion });
      setExtraction(out.extraction); setOriginal(out.extraction); setFlags(out.flags); setSource(out.source); setPromptVersion(out.promptVersion); setStage('review');
    } catch (err) { setAiError(err instanceof AiError ? err : new AiError('unknown', friendlyError(err))); } finally { setAiBusy(false); }
  });

  const goManual = handleSubmit(() => { setSource(null); setOriginal(null); setFlags(null); setPromptVersion(null); setStage('review'); });

  const confirm = async () => {
    const l = buildLocal('pending');
    if (!l || !user) return;
    if (l.extraction.summary.trim().length === 0) { toast('Add a short summary before confirming.', 'info'); return; }
    setSaving(true);
    const toNew = (x: LocalHandover): NewHandover => ({ id: x.id, orgId: x.orgId, actor: { uid: x.uid, name: x.authorName }, ...x.form, extraction: x.extraction, aiAssisted: x.aiAssisted, inferenceSource: x.inferenceSource, promptVersion: x.promptVersion, editedAfterAi: x.editedAfterAi, syncedFromOffline: false, occurredAt: new Date(x.occurredAt) });
    try {
      if (!policy.online) throw new Error('offline');
      await withTimeout(saveHandover(toNew(l)), 20000);
      await deleteLocal(l.id); setSavedOffline(false); toast('Handover saved.', 'success');
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg === 'offline' || msg === 'timeout' || !navigator.onLine) {
        await putLocal(l); setSavedOffline(true); toast('Saved on this device. It will sync when you’re back online.', 'info');
      } else { toast(friendlyError(e), 'danger'); setSaving(false); return; }
    }
    setSaving(false); setStage('saved');
  };

  const agreeCloud = async () => { await saveUserSettings(user!.uid, { cloudAiConsent: true }); patchProfile({ cloudAiConsent: true }); setConsentOpen(false); toast('Cloud fallback allowed. You can withdraw this in Settings.', 'success'); };

  if (stage === 'saved') {
    const v = getValues(); const team = teams.find((t) => t.id === v.teamId);
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-start gap-4">
          <span className={`grid size-12 shrink-0 place-items-center rounded-full ${savedOffline ? 'bg-warning-bg text-warning' : 'bg-success-bg text-success'}`}>{savedOffline ? <CloudOff className="size-6" aria-hidden /> : <CheckCircle2 className="size-6" aria-hidden />}</span>
          <div>
            <h1 className="text-2xl font-bold">{savedOffline ? 'Saved on this device' : 'Handover saved'}</h1>
            <p className="text-muted">{savedOffline ? 'It’s waiting to sync and will upload automatically when you’re online. Find it under Drafts & sync.' : 'The next shift can see it now.'}</p>
          </div>
        </div>
        {savedOffline ? <Alert tone="info">Task and incident follow-ups need a connection. Create them from the handover once it has synced.</Alert> : team ? <Panel><SuggestedActions handoverId={clientId.current} teamId={team.id} teamName={team.name} extraction={extraction} /></Panel> : null}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => nav(savedOffline ? '/handovers/drafts' : `/handovers/${clientId.current}`)}>{savedOffline ? 'View drafts & sync' : 'View handover'}</Button>
          <Button variant="outline" onClick={() => nav('/handovers')}>Back to handovers</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{stage === 'compose' ? 'New handover' : 'Review and confirm'}</h1>
        <p className="mt-1 text-muted">{stage === 'compose' ? 'Write naturally. Opsigent can turn it into structured items — you review everything before it’s saved.' : 'Nothing is saved yet. Edit anything, then confirm.'}</p>
      </div>

      {stage === 'compose' ? (
        <form className="space-y-5" onSubmit={(e) => e.preventDefault()} noValidate>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Team" error={errors.teamId?.message}>{(f) => <Select id={f.id} {...register('teamId')} aria-invalid={f.invalid}><option value="">Choose…</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>}</Field>
            <Field label="Shift" error={errors.shiftId?.message}>{(f) => <Select id={f.id} {...register('shiftId')} aria-invalid={f.invalid}><option value="">Choose…</option>{shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}</Field>
            <Field label="Equipment or area" hint="Optional">{(f) => <Select id={f.id} {...register('assetId')}><option value="">None</option>{teamAssets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>}</Field>
          </div>
          <Field label="Handover time" hint="When this handover applies.">{(f) => <Input id={f.id} type="datetime-local" value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} className="sm:max-w-xs" />}</Field>
          <Field label="Handover note" error={errors.rawNote?.message} hint={`${note.length} / ${policy.cfg.maxInputLength} characters for AI extraction`}>
            {(f) => <Textarea id={f.id} {...register('rawNote')} aria-invalid={f.invalid} aria-describedby={f.describedBy} className="min-h-48" placeholder="What happened, what you did, what’s still open, and what the next shift needs to know." />}
          </Field>
          {org.isDemo ? (
            <Field label="Demo: insert a sample note">{(f) => (
              <Select id={f.id} defaultValue="" onChange={(e) => { const k = e.target.value as keyof typeof DEMO_NOTES; if (k) setValue('rawNote', DEMO_NOTES[k], { shouldValidate: true }); }}>
                <option value="">Choose a synthetic note…</option><option value="morning">Morning shift — Equipment A stops</option><option value="afternoon">Afternoon shift — stops again</option><option value="night">Night shift — still unresolved</option>
              </Select>)}</Field>
          ) : null}

          <Panel className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-caramel" aria-hidden />AI extraction</div>
            <p className="text-sm text-muted">{route.text}</p>
            {policy.cloudBlockedReason && policy.extraction.allowed ? <p className="text-xs text-subtle">{policy.cloudBlockedReason}</p> : null}
            {consentPrompt ? <Alert tone="info" title="Cloud fallback is off">Allow cloud AI only when the local model isn’t available? <Button size="sm" variant="outline" className="ml-2" onClick={() => setConsentOpen(true)}>Review and allow</Button></Alert> : null}
            {aiError ? (
              <Alert tone="danger" title="AI extraction didn’t work">{aiError.message}
                {aiError.code === 'on-device-unavailable' || aiError.code === 'app-check' ? <> <button className="font-semibold underline" onClick={() => setSetupOpen(true)}>Open AI setup</button></> : null}
              </Alert>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void runAi()} loading={aiBusy} disabled={!route.canRun}><Sparkles className="size-4" aria-hidden />{aiBusy ? 'Extracting…' : 'Extract with AI'}</Button>
              <Button variant="outline" onClick={() => setSetupOpen(true)}>On-device setup</Button>
            </div>
          </Panel>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void goManual()}><FilePenLine className="size-4" aria-hidden />Fill in manually</Button>
            <Button variant="ghost" onClick={() => void saveDraft()}><Save className="size-4" aria-hidden />Save draft</Button>
            <Button variant="ghost" onClick={() => nav('/handovers')}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3 text-sm"><span className="font-semibold">Processed by</span><InferenceBadge source={source} />{source === null ? <span className="text-muted">You’re writing the structure yourself.</span> : <span className="text-muted">AI output is a suggestion and may be incomplete or wrong.</span>}</div>
          {flags && (flags.unverifiedEvidence.length || flags.unverifiedAssets.length) ? <Alert tone="warning" title="Some details couldn’t be matched to your note">Items marked “Not found in note” may be wrong. Fix or remove them before confirming.</Alert> : null}
          <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
            <section aria-labelledby="orig" className="space-y-2 lg:sticky lg:top-6 lg:self-start">
              <h2 id="orig" className="text-sm font-semibold">Your original note</h2>
              <div className="max-h-[60dvh] overflow-y-auto whitespace-pre-wrap rounded-2xl border border-line bg-sunken-soft p-4 text-sm leading-relaxed">{note}</div>
            </section>
            <ExtractionEditor value={extraction} onChange={setExtraction} flags={flags} />
          </div>
          <div className="sticky bottom-20 z-20 flex flex-wrap gap-2 rounded-2xl border border-line bg-surface/95 p-3 shadow-pop backdrop-blur lg:bottom-4">
            <Button onClick={() => void confirm()} loading={saving}><CheckCircle2 className="size-4" aria-hidden />{policy.online ? 'Confirm and save' : 'Confirm and save offline'}</Button>
            <Button variant="outline" onClick={() => setStage('compose')}>Back to note</Button>
            <Button variant="ghost" onClick={() => void saveDraft()}><Save className="size-4" aria-hidden />Save draft</Button>
          </div>
        </div>
      )}

      <Dialog open={setupOpen} onOpenChange={setSetupOpen} title="AI setup" wide><DeviceModelSetup /></Dialog>
      <CloudConsentDialog open={consentOpen} scope="extraction" onAgree={agreeCloud} onCancel={() => setConsentOpen(false)} />
      <p className="text-center text-xs text-subtle"><Link to="/settings" className="underline underline-offset-4">AI & privacy settings</Link></p>
    </div>
  );
}
