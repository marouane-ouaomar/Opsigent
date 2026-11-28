import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { label } from '@/lib/utils';
import type { HandoverStatus, IncidentStatus, Priority, Severity, TaskStatus } from '@/types/domain';

type Tone = 'neutral' | 'success' | 'danger' | 'warning' | 'info' | 'brand';
const tones: Record<Tone, string> = {
  neutral: 'bg-sunken text-fg',
  success: 'bg-success-bg text-success',
  danger: 'bg-danger-bg text-danger',
  warning: 'bg-warning-bg text-warning',
  info: 'bg-info-bg text-info',
  brand: 'bg-espresso text-cream',
};

export function Badge({ tone = 'neutral', children, className, title }: { tone?: Tone; children: ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>
      {children}
    </span>
  );
}

/** Status is always conveyed by text as well as colour. */
const prioTone: Record<Priority | Severity, Tone> = { low: 'neutral', medium: 'warning', high: 'danger' };
export const PriorityBadge = ({ value }: { value: Priority | Severity | 'unknown' }) =>
  value === 'unknown' ? <Badge>Unknown</Badge> : <Badge tone={prioTone[value]}>{label(value)}</Badge>;

const taskTone: Record<TaskStatus, Tone> = { pending: 'neutral', in_progress: 'info', blocked: 'danger', completed: 'success' };
export const TaskStatusBadge = ({ value }: { value: TaskStatus }) => <Badge tone={taskTone[value]}>{label(value)}</Badge>;

const incTone: Record<IncidentStatus, Tone> = { reported: 'danger', under_review: 'warning', in_progress: 'info', resolved: 'success' };
export const IncidentStatusBadge = ({ value }: { value: IncidentStatus }) => <Badge tone={incTone[value]}>{label(value)}</Badge>;

const hoTone: Record<HandoverStatus, Tone> = { open: 'warning', reviewed: 'info', clear: 'success' };
const hoText: Record<HandoverStatus, string> = { open: 'Open items', reviewed: 'Reviewed', clear: 'All clear' };
export const HandoverStatusBadge = ({ value }: { value: HandoverStatus }) => <Badge tone={hoTone[value]}>{hoText[value]}</Badge>;
