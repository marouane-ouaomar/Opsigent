import * as S from '@radix-ui/react-switch';
import { useId } from 'react';

export function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
        {description ? <p id={`${id}-d`} className="mt-0.5 text-sm text-muted">{description}</p> : null}
      </div>
      <S.Root id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} aria-describedby={description ? `${id}-d` : undefined}
        className="relative h-7 w-12 shrink-0 rounded-full border border-line-strong bg-sunken transition-colors data-[state=checked]:bg-primary disabled:opacity-50">
        <S.Thumb className="block size-5 translate-x-1 rounded-full bg-caramel transition-transform data-[state=checked]:translate-x-6 data-[state=checked]:bg-on-primary" />
      </S.Root>
    </div>
  );
}
