import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ListChecks } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { Checkbox, Select } from '@/components/ui/form';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/app/AuthProvider';
import { useOrg } from '@/app/OrgProvider';
import { createTask } from '@/services/data/tasks';
import { createIncident } from '@/services/data/incidents';
import { friendlyError } from '@/lib/errors';
import { isSupervisor, type Priority, type Severity } from '@/types/domain';
import type { Extraction } from '@/schemas/extraction';

interface Props { handoverId: string; teamId: string; teamName: string; extraction: Extraction }

/** AI suggests; a human decides. Nothing here is created, assigned or prioritised without an explicit click. */
export function SuggestedActions({ handoverId, teamId, teamName, extraction }: Props) {
  const { user } = useAuth();
  const { org, member, members } = useOrg();
  const toast = useToast();
  const actor = { uid: user?.uid ?? '', name: member.displayName };
  const canAssign = isSupervisor(member.role);
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [prio, setPrio] = useState<Record<number, Priority>>({});
  const [assignee, setAssignee] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [sev, setSev] = useState<Record<number, Severity>>({});
  const [safety, setSafety] = useState<Record<number, boolean>>({});

  const createSelected = async () => {
    setBusy(true);
    try {
      let n = 0;
      for (const [i, u] of extraction.unresolvedItems.entries()) {
        if (!picked[i]) continue;
        const a = canAssign && assignee[i] ? members.find((m) => m.uid === assignee[i]) : undefined;
        await createTask({
          orgId: org.id, actor, title: u.description.slice(0, 140), description: u.evidence ? `From handover note: “${u.evidence}”` : '', teamId, teamName,
          priority: prio[i] ?? (u.suggestedPriority === 'unknown' ? 'medium' : u.suggestedPriority), dueDate: null,
          assigneeId: a?.uid ?? null, assigneeName: a?.displayName ?? null, handoverId,
        });
        n++; setDone((d) => new Set(d).add(`t${i}`));
      }
      toast(n ? `Created ${n} task${n > 1 ? 's' : ''}.` : 'Select at least one item first.', n ? 'success' : 'info');
    } catch (e) { toast(friendlyError(e), 'danger'); } finally { setBusy(false); }
  };

  const reportIncident = async (i: number) => {
    const inc = extraction.incidents[i]; if (!inc) return;
    setBusy(true);
    try {
      await createIncident({ orgId: org.id, actor, title: inc.description.slice(0, 140), description: inc.evidence || inc.description, assetId: null, assetName: inc.asset, teamId, teamName, severity: sev[i] ?? 'medium', safetyRelated: safety[i] ?? false, handoverId });
      setDone((d) => new Set(d).add(`i${i}`)); toast('Incident reported.', 'success');
    } catch (e) { toast(friendlyError(e), 'danger'); } finally { setBusy(false); }
  };

  if (!extraction.unresolvedItems.length && !extraction.incidents.length) {
    return <p className="text-sm text-muted">No unresolved items or incidents in this handover, so there’s nothing to follow up.</p>;
  }

  return (
    <div className="space-y-6">
      {extraction.unresolvedItems.length ? (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold"><ListChecks className="size-5 text-caramel" aria-hidden />Turn unresolved items into tasks?</h3>
          <p className="text-sm text-muted">Opsigent never assigns people or sets priority on its own. Choose what to create.</p>
          {extraction.unresolvedItems.map((u, i) => (
            <div key={i} className="space-y-2 rounded-2xl bg-sunken-soft p-3">
              <Checkbox checked={!!picked[i]} disabled={done.has(`t${i}`)} onChange={(e) => setPicked((p) => ({ ...p, [i]: e.target.checked }))} label={done.has(`t${i}`) ? <>{u.description} <em className="text-success">(created)</em></> : u.description} />
              {picked[i] && !done.has(`t${i}`) ? (
                <div className="grid gap-2 pl-8 sm:grid-cols-2">
                  <Select aria-label="Task priority" value={prio[i] ?? (u.suggestedPriority === 'unknown' ? 'medium' : u.suggestedPriority)} onChange={(e) => setPrio((p) => ({ ...p, [i]: e.target.value as Priority }))}>
                    <option value="low">Priority: low</option><option value="medium">Priority: medium</option><option value="high">Priority: high</option>
                  </Select>
                  {canAssign ? (
                    <Select aria-label="Assign to" value={assignee[i] ?? ''} onChange={(e) => setAssignee((p) => ({ ...p, [i]: e.target.value }))}>
                      <option value="">Unassigned</option>{members.map((m) => <option key={m.uid} value={m.uid}>{m.displayName}</option>)}
                    </Select>
                  ) : <p className="self-center text-xs text-subtle">A supervisor will assign this task.</p>}
                </div>
              ) : null}
            </div>
          ))}
          <Button onClick={() => void createSelected()} loading={busy} disabled={!Object.values(picked).some(Boolean)}>Create selected tasks</Button>
        </div>
      ) : null}

      {extraction.incidents.length ? (
        <div className="space-y-3">
          <h3 className="font-semibold">Report incidents formally?</h3>
          <Alert tone="warning" title="Safety needs a human">Opsigent doesn’t judge safety or advise restarting, shutting down or repairing equipment. If anything may be safety-related, tick the box so a supervisor assesses it.</Alert>
          {extraction.incidents.map((inc, i) => (
            <div key={i} className="space-y-2 rounded-2xl bg-sunken-soft p-3">
              <p className="text-sm font-medium">{inc.description}</p>
              {done.has(`i${i}`) ? <p className="text-sm text-success">Reported.</p> : (
                <div className="grid gap-2 sm:grid-cols-[10rem_1fr_auto] sm:items-center">
                  <Select aria-label="Confirmed severity" value={sev[i] ?? 'medium'} onChange={(e) => setSev((p) => ({ ...p, [i]: e.target.value as Severity }))}><option value="low">Severity: low</option><option value="medium">Severity: medium</option><option value="high">Severity: high</option></Select>
                  <Checkbox checked={!!safety[i]} onChange={(e) => setSafety((p) => ({ ...p, [i]: e.target.checked }))} label="May be safety-related" />
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void reportIncident(i)}>Report incident</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : null}
      <p className="text-sm"><Link to="/tasks" className="font-semibold underline underline-offset-4">Go to tasks</Link></p>
    </div>
  );
}
