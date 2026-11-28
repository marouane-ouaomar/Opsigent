import { useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Navigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { Alert } from '@/components/ui/feedback';
import { Logo } from '@/components/layout/Logo';
import { useAuth } from '@/app/AuthProvider';
import { resetSchema, signInSchema, signUpSchema } from '@/schemas/forms';
import { friendlyError } from '@/lib/errors';
import { isFirebaseConfigured } from '@/firebase/config';
import { cn } from '@/lib/utils';

type Mode = 'signin' | 'signup' | 'reset';
type Values = { email: string; password: string };

export default function AuthPage() {
  const { user, loading, signIn, signUp, signInWithGoogle, resetPassword } = useAuth();
  const loc = useLocation() as { state?: { expired?: boolean } };
  const [mode, setMode] = useState<Mode>('signin');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const schema = mode === 'signin' ? signInSchema : mode === 'signup' ? signUpSchema : resetSchema;
  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<Values>({ resolver: zodResolver(schema as never) as unknown as Resolver<Values> });

  if (!loading && user) return <Navigate to="/" replace />;

  const submit = handleSubmit(async (v) => {
    setError(null); setInfo(null);
    try {
      if (mode === 'signin') await signIn(v.email, v.password);
      else if (mode === 'signup') await signUp(v.email, v.password);
      else { await resetPassword(v.email); setInfo('If an account exists for that email, a reset link is on its way.'); }
    } catch (e) { setError(friendlyError(e)); }
  });

  const tabs: { id: Mode; label: string }[] = [{ id: 'signin', label: 'Sign in' }, { id: 'signup', label: 'Create account' }];

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-espresso p-12 text-cream lg:flex">
        <div aria-hidden className="absolute -bottom-40 -right-40 size-[34rem] rounded-full bg-gradient-to-br from-sand to-walnut opacity-25" />
        <div aria-hidden className="absolute -bottom-24 -right-24 size-[24rem] rounded-full bg-walnut/60" />
        <Logo className="text-cream [&_svg]:size-10" />
        <div className="relative max-w-md space-y-4">
          <h1 className="text-4xl font-bold leading-tight">Every shift leaves the next shift informed.</h1>
          <p className="text-lg text-sand">Nothing important gets lost between handovers. Opsigent turns shift notes into structured, trackable operational intelligence.</p>
        </div>
        <p className="relative text-sm text-sand/80">Private on-device AI where your browser supports it · cloud AI only with consent</p>
      </div>

      <main className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm space-y-6">
          <Logo className="lg:hidden" />
          <div>
            <h1 className="text-2xl font-bold">{mode === 'reset' ? 'Reset your password' : mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
            <p className="mt-1 text-sm text-muted">{mode === 'reset' ? 'We’ll email you a link to choose a new password.' : 'Stay connected. Keep operations seamless.'}</p>
          </div>

          {!isFirebaseConfigured ? <Alert tone="warning" title="Firebase isn’t configured">Copy <code>.env.example</code> to <code>.env</code> and add your Firebase web app config. See the README.</Alert> : null}
          {loc.state?.expired ? <Alert tone="info" title="Your session ended">Sign in again to continue.</Alert> : null}

          {mode !== 'reset' ? (
            <div role="tablist" aria-label="Account" className="grid grid-cols-2 gap-1 rounded-full bg-sunken p-1">
              {tabs.map((t) => (
                <button key={t.id} role="tab" aria-selected={mode === t.id} onClick={() => { setMode(t.id); setError(null); reset(); }}
                  className={cn('min-h-10 rounded-full text-sm font-semibold', mode === t.id ? 'bg-surface text-fg shadow-card' : 'text-muted')}>{t.label}</button>
              ))}
            </div>
          ) : null}

          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label="Email" error={errors.email?.message}>{(f) => <Input {...register('email')} id={f.id} type="email" autoComplete="email" inputMode="email" aria-invalid={f.invalid} aria-describedby={f.describedBy} />}</Field>
            {mode !== 'reset' ? (
              <Field label="Password" hint={mode === 'signup' ? 'At least 8 characters.' : undefined} error={errors.password?.message}>
                {(f) => <Input {...register('password')} id={f.id} type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} aria-invalid={f.invalid} aria-describedby={f.describedBy} />}
              </Field>
            ) : null}
            {error ? <Alert tone="danger">{error}</Alert> : null}
            {info ? <Alert tone="success">{info}</Alert> : null}
            <Button type="submit" size="lg" className="w-full" loading={isSubmitting} disabled={!isFirebaseConfigured}>
              {mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
            </Button>
          </form>

          {mode !== 'reset' ? (
            <>
              <div className="flex items-center gap-3 text-xs text-subtle"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
              <Button variant="outline" size="lg" className="w-full" disabled={!isFirebaseConfigured} onClick={() => { setError(null); void signInWithGoogle().catch((e) => setError(friendlyError(e))); }}>Continue with Google</Button>
            </>
          ) : null}

          <p className="text-center text-sm">
            {mode === 'signin' ? <button className="font-semibold underline underline-offset-4" onClick={() => { setMode('reset'); setError(null); }}>Forgot your password?</button> : null}
            {mode === 'reset' ? <button className="font-semibold underline underline-offset-4" onClick={() => { setMode('signin'); setInfo(null); }}>Back to sign in</button> : null}
          </p>
        </div>
      </main>
    </div>
  );
}
