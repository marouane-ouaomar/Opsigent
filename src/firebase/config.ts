import { initializeApp, getApps, type FirebaseApp, type FirebaseOptions } from 'firebase/app';

const env = import.meta.env;

export const firebaseOptions: FirebaseOptions = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

/** True when the required public web-app config is present. The UI shows setup guidance when false. */
export const isFirebaseConfigured = Boolean(
  firebaseOptions.apiKey && firebaseOptions.projectId && firebaseOptions.appId && firebaseOptions.authDomain,
);

export const useEmulators = env.VITE_USE_EMULATORS === 'true';

export const app: FirebaseApp = getApps()[0] ?? initializeApp(
  isFirebaseConfigured
    ? firebaseOptions
    : // Placeholder so modules can load; nothing is sent anywhere because the UI blocks on isFirebaseConfigured.
      { apiKey: 'unconfigured', projectId: 'unconfigured', appId: 'unconfigured', authDomain: 'unconfigured' },
);
