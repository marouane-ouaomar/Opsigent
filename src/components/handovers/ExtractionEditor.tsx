import { AlertTriangle, ListChecks, Plus, Trash2, Wrench, HelpCircle, ArrowRightCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Select, Textarea } from '@/components/ui/form';
import type { Extraction } from '@/schemas/extraction';
import type { VerificationFlags } from '@/schemas/extraction';
import { cn } from '@/lib/utils';

interface Props {
  value: Extraction;
  onChange: (next: Extraction) => void;
  flags?: VerificationFlags | null;
  readOnly?: boolean;
}

const sevOptions = ['unknown', 'low', 'medium', 'high'] as const;

function Block({ title, icon: Icon, tone, children, onAdd, addLabel, count }: { title: string; icon: typeof Wrench; tone?: 'warn' | 'danger'; children: React.ReactNode; onAdd?: () => void; addLabel?: string; count: number }) {
  return (
    <section className={cn('space-y-3 border-l-4 pl-4', tone === 'danger' ? 'border-danger' : tone === 'warn' ? 'border-warning' : 'border-line-strong')}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><Icon className="size-4 text-caramel" aria-hidden />{title}<span className="text-subtle">({count})</span></h3>
        {onAdd ? <Button size="sm" variant="ghost" onClick={onAdd}><Plus className="size-4" aria-hidden />{addLabel ?? 'Add'}</Button> : null}
      </div>
      {count === 0 ? <p className="text-sm text-subtle">None.</p> : null}
      {children}
    </section>
  );
}

const Unverified = ({ title }: { title: string }) => (
  <Badge tone="warning" title={title}><AlertTriangle className="size-3.5" aria-hidden />Not found in note — check</Badge>
);

/** Review/edit surface. The worker stays in control: every AI field is editable, removable and addable. */
export function ExtractionEditor({ value, onChange, flags, readOnly }: Props) {
  const set = (patch: Partial<Extraction>) => onChange({ ...value, ...patch });
  const upd = <K extends 'incidents' | 'actionsTaken' | 'unresolvedItems'>(key: K, i: number, patch: Partial<Extraction[K][number]>) =>
    set({ [key]: value[key].map((x, idx) => (idx === i ? { ...x, ...patch } : x)) } as Partial<Extraction>);
  const rm = <K extends 'incidents' | 'actionsTaken' | 'unresolvedItems' | 'nextShiftInstructions' | 'missingInformation'>(key: K, i: number) =>
    set({ [key]: value[key].filter((_, idx) => idx !== i) } as Partial<Extraction>);
  const bad = (p: string) => flags?.unverifiedEvidence.includes(p);
  const badAsset = (p: string) => flags?.unverifiedAssets.includes(p);
  const del = (label: string, onClick: () => void) => !readOnly && (
    <Button size="icon" variant="ghost" aria-label={`Remove ${label}`} onClick={onClick}><Trash2 className="size-4" aria-hidden /></Button>
  );

  return (
    <div className="space-y-7">
      <div className="space-y-1.5">
        <label htmlFor="ex-summary" className="text-sm font-semibold">Summary for the next shift</label>
        <Textarea id="ex-summary" value={value.summary} readOnly={readOnly} onChange={(e) => set({ summary: e.target.value })} className="min-h-20" />
      </div>

      <Block title="Incidents encountered" icon={AlertTriangle} tone="danger" count={value.incidents.length}
        onAdd={readOnly ? undefined : () => set({ incidents: [...value.incidents, { description: '', asset: null, severity: 'unknown', evidence: '' }] })} addLabel="Add incident">
        {value.incidents.map((inc, i) => (
          <div key={i} className="space-y-2 rounded-2xl bg-sunken-soft p-3">
            <div className="flex gap-2"><Input aria-label={`Incident ${i + 1} description`} value={inc.description} readOnly={readOnly} onChange={(e) => upd('incidents', i, { description: e.target.value })} />{del(`incident ${i + 1}`, () => rm('incidents', i))}</div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input aria-label={`Incident ${i + 1} equipment`} placeholder="Equipment (optional)" value={inc.asset ?? ''} readOnly={readOnly} onChange={(e) => upd('incidents', i, { asset: e.target.value || null })} />
              <Select aria-label={`Incident ${i + 1} severity`} value={inc.severity} disabled={readOnly} onChange={(e) => upd('incidents', i, { severity: e.target.value as (typeof sevOptions)[number] })}>
                {sevOptions.map((s) => <option key={s} value={s}>{s === 'unknown' ? 'Severity: not stated' : `Severity: ${s}`}</option>)}
              </Select>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-subtle">
              {inc.evidence ? <span>“{inc.evidence}”</span> : null}
              {bad(`incidents.${i}`) ? <Unverified title="This quote is not in the original note" /> : null}
              {badAsset(`incidents.${i}.asset`) ? <Unverified title="This equipment name is not in the original note" /> : null}
            </div>
          </div>
        ))}
      </Block>

      <Block title="Actions already taken" icon={Wrench} count={value.actionsTaken.length}
        onAdd={readOnly ? undefined : () => set({ actionsTaken: [...value.actionsTaken, { description: '', evidence: '' }] })} addLabel="Add action">
        {value.actionsTaken.map((a, i) => (
          <div key={i} className="space-y-1.5">
            <div className="flex gap-2"><Input aria-label={`Action ${i + 1}`} value={a.description} readOnly={readOnly} onChange={(e) => upd('actionsTaken', i, { description: e.target.value })} />{del(`action ${i + 1}`, () => rm('actionsTaken', i))}</div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-subtle">{a.evidence ? <span>“{a.evidence}”</span> : null}{bad(`actionsTaken.${i}`) ? <Unverified title="This quote is not in the original note" /> : null}</div>
          </div>
        ))}
      </Block>

      <Block title="Unresolved problems" icon={ListChecks} tone="warn" count={value.unresolvedItems.length}
        onAdd={readOnly ? undefined : () => set({ unresolvedItems: [...value.unresolvedItems, { description: '', suggestedPriority: 'unknown', evidence: '' }] })} addLabel="Add item">
        {value.unresolvedItems.map((u, i) => (
          <div key={i} className="space-y-2 rounded-2xl bg-sunken-soft p-3">
            <div className="flex gap-2"><Input aria-label={`Unresolved item ${i + 1}`} value={u.description} readOnly={readOnly} onChange={(e) => upd('unresolvedItems', i, { description: e.target.value })} />{del(`unresolved item ${i + 1}`, () => rm('unresolvedItems', i))}</div>
            <Select aria-label={`Unresolved item ${i + 1} priority`} value={u.suggestedPriority} disabled={readOnly} onChange={(e) => upd('unresolvedItems', i, { suggestedPriority: e.target.value as (typeof sevOptions)[number] })}>
              {sevOptions.map((s) => <option key={s} value={s}>{s === 'unknown' ? 'Priority: not stated' : `Priority: ${s}`}</option>)}
            </Select>
            <div className="flex flex-wrap items-center gap-2 text-xs text-subtle">{u.evidence ? <span>“{u.evidence}”</span> : null}{bad(`unresolvedItems.${i}`) ? <Unverified title="This quote is not in the original note" /> : null}</div>
          </div>
        ))}
      </Block>

      <Block title="Instructions for the next shift" icon={ArrowRightCircle} count={value.nextShiftInstructions.length}
        onAdd={readOnly ? undefined : () => set({ nextShiftInstructions: [...value.nextShiftInstructions, ''] })} addLabel="Add instruction">
        {value.nextShiftInstructions.map((t, i) => (
          <div key={i} className="flex gap-2"><Input aria-label={`Instruction ${i + 1}`} value={t} readOnly={readOnly} onChange={(e) => set({ nextShiftInstructions: value.nextShiftInstructions.map((x, idx) => (idx === i ? e.target.value : x)) })} />{del(`instruction ${i + 1}`, () => rm('nextShiftInstructions', i))}</div>
        ))}
      </Block>

      {value.missingInformation.length ? (
        <Block title="Not mentioned in the note" icon={HelpCircle} count={value.missingInformation.length}>
          <ul className="space-y-1.5">
            {value.missingInformation.map((m, i) => (
              <li key={i} className="flex items-center justify-between gap-2 text-sm"><span>{m}</span>{del(`missing item ${i + 1}`, () => rm('missingInformation', i))}</li>
            ))}
          </ul>
          <p className="text-xs text-subtle">Consider adding these to the note so the next shift isn’t left guessing.</p>
        </Block>
      ) : null}
    </div>
  );
}
