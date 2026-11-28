import { useEffect } from 'react';
import { CheckCircle2, Download, Monitor, RefreshCw, ShieldAlert, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { refreshDeviceSupport, setupDeviceModel, useDeviceState } from '@/services/ai/deviceModel';
import { modelKeyFor } from '@/services/ai/extraction';
import { getAppCheckStatus } from '@/firebase/app-check';
import { useAiPolicy } from '@/hooks/useAiPolicy';

/** Device compatibility → init → download progress → ready / unsupported / error (+retry). Never claims the model is ready without proof. */
export function DeviceModelSetup() {
  const s = useDeviceState();
  const policy = useAiPolicy();
  useEffect(() => { void refreshDeviceSupport(); }, []);

  const extraction = policy.extraction;
  const appCheck = getAppCheckStatus();
  const blockedByAppCheck = appCheck.state !== 'active' && appCheck.state !== 'debug';

  const start = () => {
    if (!extraction.allowed) return;
    const mode = extraction.mode;
    void setupDeviceModel(modelKeyFor(mode, policy.cfg.cloudModelId), async () => {
      const logic = await import('@/firebase/ai-logic');
      return logic.getExtractionModel(mode, policy.cfg.cloudModelId);
    });
  };

  const support = s.support;
  const pct = Math.round(s.progress * 100);

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sunken text-walnut">{support?.isMobile ? <Smartphone className="size-5" aria-hidden /> : <Monitor className="size-5" aria-hidden />}</span>
        <div>
          <h3 className="font-semibold">On-device AI (Chrome Gemini Nano)</h3>
          <p className="text-sm text-muted">Runs entirely in your browser. Notes processed this way never leave the device. Needs desktop Chrome 139+ and a compatible computer.</p>
        </div>
      </div>

      {blockedByAppCheck ? (
        <Alert tone="warning" title="App Check is not configured">{appCheck.detail} Firebase AI Logic requires App Check before any request.</Alert>
      ) : null}

      {s.phase === 'checking' || s.phase === 'idle' ? <p className="text-sm text-muted">Checking this device…</p> : null}

      {s.phase === 'unsupported' ? (
        <Alert tone="info" title="On-device AI isn’t available here">
          {support?.reason ?? 'This browser or device can’t run the local model.'} {policy.cloudPermitted ? 'Cloud AI is permitted, so extraction will use the cloud.' : 'Cloud AI is not permitted for you, so AI extraction is unavailable — you can still write handovers manually.'}
        </Alert>
      ) : null}

      {s.phase === 'downloadable' ? (
        <div className="space-y-2">
          <p className="text-sm text-muted">The local model {support?.availability === 'available' ? 'is installed. Start it for this session.' : 'needs a one-time download (can take several minutes and use a few GB of storage).'}</p>
          <Button onClick={start} disabled={!extraction.allowed || blockedByAppCheck}><Download className="size-4" aria-hidden />{support?.availability === 'available' ? 'Start on-device AI' : 'Download and set up'}</Button>
        </div>
      ) : null}

      {s.phase === 'initializing' || s.phase === 'downloading' ? (
        <div className="space-y-2">
          <div className="flex justify-between text-sm"><span>{s.phase === 'initializing' ? 'Preparing the local model…' : 'Downloading the local model…'}</span><span className="tabular-nums">{pct}%</span></div>
          <div role="progressbar" aria-label="Local model download" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2.5 overflow-hidden rounded-full bg-sunken">
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-subtle">You can keep using Opsigent. Don’t close this tab until the download finishes.</p>
        </div>
      ) : null}

      {s.phase === 'ready' ? <Alert tone="success" title="On-device model ready"><span className="inline-flex items-center gap-1"><CheckCircle2 className="size-4" aria-hidden />Each result still shows the route that actually processed it.</span></Alert> : null}

      {s.phase === 'error' ? (
        <div className="space-y-2">
          <Alert tone="danger" title="Setup didn’t finish">{s.error}</Alert>
          <Button variant="outline" onClick={start}><RefreshCw className="size-4" aria-hidden />Retry setup</Button>
        </div>
      ) : null}

      <p className="flex items-start gap-2 text-xs text-subtle"><ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />This panel is a compatibility hint. The badge on every extraction shows the route Firebase AI Logic reports for that request.</p>
    </div>
  );
}
