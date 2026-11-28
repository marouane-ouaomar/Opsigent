import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from 'firebase/app-check';
import { app, isFirebaseConfigured, useEmulators } from './config';

export type AppCheckState = 'active' | 'debug' | 'unconfigured' | 'disabled-emulator';

export interface AppCheckStatus {
  state: AppCheckState;
  detail: string;
}

let instance: AppCheck | null = null;
let status: AppCheckStatus = { state: 'unconfigured', detail: 'App Check has not been initialized.' };

export const getAppCheckStatus = () => status;

/**
 * Must run before any Firebase AI Logic request.
 *
 * - Production: requires a reCAPTCHA Enterprise site key. If missing, App Check stays UNCONFIGURED and AI calls are
 *   blocked (see ai-logic.ts) — the debug provider is never used silently.
 * - Debug: only when VITE_APPCHECK_DEBUG=true AND (dev build OR VITE_APPCHECK_ALLOW_DEBUG_IN_PROD=true).
 *   The SDK generates the token itself and prints it once to the browser console for you to register in the Firebase
 *   console. No token value ever lives in source or env files.
 */
export function initAppCheck(): AppCheckStatus {
  if (instance) return status;
  const env = import.meta.env;

  if (!isFirebaseConfigured) {
    status = { state: 'unconfigured', detail: 'Firebase is not configured.' };
    return status;
  }
  if (useEmulators) {
    status = { state: 'disabled-emulator', detail: 'Running against emulators; App Check is skipped. Cloud AI is unavailable.' };
    return status;
  }

  const debugRequested = env.VITE_APPCHECK_DEBUG === 'true';
  const debugAllowed = env.DEV || env.VITE_APPCHECK_ALLOW_DEBUG_IN_PROD === 'true';
  const siteKey = env.VITE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY as string | undefined;

  if (debugRequested && debugAllowed) {
    (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    instance = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey || 'debug-provider-ignores-site-key'),
      isTokenAutoRefreshEnabled: true,
    });
    status = { state: 'debug', detail: 'App Check debug provider active. Register the token printed in the console.' };
    return status;
  }

  if (!siteKey) {
    status = {
      state: 'unconfigured',
      detail: 'VITE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY is not set. Cloud AI and on-device AI are disabled until App Check is configured.',
    };
    return status;
  }

  instance = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: true,
  });
  status = { state: 'active', detail: 'reCAPTCHA Enterprise attestation active.' };
  return status;
}
