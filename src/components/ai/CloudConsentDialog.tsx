import { useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';

export function CloudConsentDialog({ open, scope, count, onAgree, onCancel }: {
  open: boolean; scope: 'extraction' | 'insights'; count?: number; onAgree: () => Promise<void> | void; onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }} title="Send to cloud AI?"
      description={scope === 'extraction' ? 'Only if the on-device model can’t handle this note.' : 'Cross-shift analysis always runs in the cloud.'}
      footer={<><Button variant="ghost" onClick={onCancel}>{scope === 'extraction' ? 'Keep local only' : 'Cancel'}</Button>
        <Button loading={busy} onClick={async () => { setBusy(true); try { await onAgree(); } finally { setBusy(false); } }}>I agree</Button></>}>
      <div className="space-y-3 text-sm">
        {scope === 'extraction' ? (
          <p>Opsigent tries <strong>on-device AI first</strong>. If that isn’t available, the text of this handover note is sent through <strong>Firebase AI Logic</strong> to a Google-hosted Gemini model to extract structure.</p>
        ) : (
          <p>The <strong>confirmed, structured content</strong> of {count ?? 'the selected'} handover{count === 1 ? '' : 's'} (summaries, incidents, actions, open items — not raw notes, names or emails) is sent through <strong>Firebase AI Logic</strong> to a Google-hosted Gemini model.</p>
        )}
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>Nothing is sent until you press the button that starts AI processing.</li>
          <li>Results are suggestions: you review and confirm before anything is saved.</li>
          <li>You can withdraw consent any time in Settings.</li>
        </ul>
        <Alert tone="warning">Don’t include personal data or confidential information you’re not allowed to share outside your organization.</Alert>
      </div>
    </Dialog>
  );
}
