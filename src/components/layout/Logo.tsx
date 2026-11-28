import { useId } from 'react';
import { cn } from '@/lib/utils';

/** Ring symbol from the Opsigent brand kit (sand → walnut gradient) + Sora wordmark. */
export function LogoMark({ className }: { className?: string }) {
  const g = useId();
  return (
    <svg viewBox="0 0 100 100" className={cn('size-8', className)} aria-hidden>
      <defs>
        <linearGradient id={g} x1="12" y1="10" x2="88" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F1B98A" />
          <stop offset="0.5" stopColor="#C68A55" />
          <stop offset="1" stopColor="#5A3B22" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="36" fill="none" stroke={`url(#${g})`} strokeWidth="19" />
    </svg>
  );
}

export function Logo({ className, word = true }: { className?: string; word?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      {word ? <span className="text-xl font-bold tracking-tight">Opsigent</span> : <span className="sr-only">Opsigent</span>}
    </span>
  );
}
