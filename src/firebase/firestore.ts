import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { app, useEmulators } from './config';

function createDb(): Firestore {
  try {
    // Persistent cache = offline *database reads* of data already fetched. This is separate from the
    // IndexedDB draft queue in lib/offline, which holds not-yet-submitted handovers.
    return initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    return getFirestore(app); // already initialised (HMR) or IndexedDB unavailable
  }
}

export const db = createDb();
if (useEmulators) {
  try {
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  } catch {
    /* already connected */
  }
}
