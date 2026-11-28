import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  GoogleAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword,
  signInWithPopup, signOut as fbSignOut, type User,
} from 'firebase/auth';
import { auth, browserPopupRedirectResolver } from '@/firebase/auth';
import { isFirebaseConfigured } from '@/firebase/config';

interface AuthCtx {
  user: User | null;
  loading: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
}
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    // Unconfigured: make no Firebase calls at all (the placeholder app would try to reach a fake auth domain).
    if (!isFirebaseConfigured) { setLoading(false); return; }
    return onAuthStateChanged(auth, (u) => { setUser(u); setLoading(false); });
  }, []);

  const signIn = useCallback(async (e: string, p: string) => { await signInWithEmailAndPassword(auth, e, p); }, []);
  const signUp = useCallback(async (e: string, p: string) => { await createUserWithEmailAndPassword(auth, e, p); }, []);
  const signInWithGoogle = useCallback(async () => { await signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver); }, []);
  const resetPassword = useCallback(async (e: string) => { await sendPasswordResetEmail(auth, e); }, []);
  const signOut = useCallback(async () => { await fbSignOut(auth); }, []);

  const value = useMemo(() => ({ user, loading, signIn, signUp, signInWithGoogle, resetPassword, signOut }), [user, loading, signIn, signUp, signInWithGoogle, resetPassword, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}
