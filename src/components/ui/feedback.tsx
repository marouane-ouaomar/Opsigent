import { AlertTriangle, CheckCircle2, Info, Loader2, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn('skeleton h-4', className)} />;

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-4">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export const Spinner = ({ label = 'Loading' }: { label?: string }) => (
  <span role="status" className="inline-flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" aria-hidden />{label}…</span>
);

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-sunken text-caramel"><Icon className="size-7" aria-hidden /></span>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="max-w-sm text-sm text-muted">{body}</p>
      {action}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', body, onRetry }: { title?: string; body: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-[var(--radius-card)] border border-danger/40 bg-danger-bg p-5 text-danger">
      <div className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-5" aria-hidden />{title}</div>
      <p className="text-sm">{body}</p>
      {onRetry ? <Button size="sm" variant="outline" onClick={onRetry}>Try again</Button> : null}
    </div>
  );
}

const alertStyles = { info: 'bg-info-bg text-info', warning: 'bg-warning-bg text-warning', success: 'bg-success-bg text-success', danger: 'bg-danger-bg text-danger' } as const;
const alertIcons = { info: Info, warning: AlertTriangle, success: CheckCircle2, danger: AlertTriangle } as const;
export function Alert({ tone = 'info', title, children, className }: { tone?: keyof typeof alertStyles; title?: string; children?: ReactNode; className?: string }) {
  const Icon = alertIcons[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-2xl p-4 text-sm', alertStyles[tone], className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="space-y-1">{title ? <p className="font-semibold">{title}</p> : null}{children ? <div>{children}</div> : null}</div>
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const ini = name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
  return <span aria-hidden className={cn('grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-xs font-bold text-walnut', className)}>{ini}</span>;
}

/** Section with a title row; avoids wrapping every block in a card. */
export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const Panel = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn('rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-card sm:p-5', className)}>{children}</div>
);
