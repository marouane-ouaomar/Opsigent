import {
  browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, getAuth, indexedDBLocalPersistence, initializeAuth, type Auth,
} from 'firebase/auth';
import { app, isFirebaseConfigured, useEmulators } from './config';

/**
 * Auth is initialized WITHOUT the popup/redirect resolver. The default getAuth() eagerly loads Google's gapi script
 * (apis.google.com) on every page load, which adds a third-party request and console errors when offline.
 * The resolver is supplied only when the user actually chooses Google sign-in (see AuthProvider).
 */
function createAuth(): Auth {
  try {
    return initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  } catch {
    return getAuth(app); // already initialized (HMR)
  }
}

export const auth = createAuth();
export { browserPopupRedirectResolver };

if (isFirebaseConfigured && useEmulators) {
  try {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  } catch {
    /* already connected (HMR) */
  }
}
