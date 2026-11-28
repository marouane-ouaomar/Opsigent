import { useEffect, useState, type DependencyList } from 'react';
import type { Unsubscribe } from 'firebase/firestore';

export interface SubState<T> { data: T; loading: boolean; error: Error | null }

/** Subscribes to a Firestore listener and ALWAYS unsubscribes on unmount/dependency change. */
export function useSubscription<T>(
  subscribe: ((cb: (v: T) => void, onError: (e: Error) => void) => Unsubscribe) | null,
  deps: DependencyList,
  initial: T,
): SubState<T> {
  const [state, setState] = useState<SubState<T>>({ data: initial, loading: subscribe !== null, error: null });
  useEffect(() => {
    if (!subscribe) { setState({ data: initial, loading: false, error: null }); return; }
    setState((s) => ({ ...s, loading: true, error: null }));
    const unsub = subscribe(
      (data) => setState({ data, loading: false, error: null }),
      (error) => setState((s) => ({ ...s, loading: false, error })),
    );
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}
