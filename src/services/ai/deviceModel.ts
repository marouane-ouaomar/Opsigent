import { useSyncExternalStore } from 'react';

/** Minimal typing for Chrome's built-in Prompt API global, used ONLY for a compatibility hint. */
interface LanguageModelGlobal {
  availability(options?: unknown): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
}
declare global {
  var LanguageModel: LanguageModelGlobal | undefined;
}

export type DevicePhase = 'idle' | 'checking' | 'unsupported' | 'downloadable' | 'downloading' | 'initializing' | 'ready' | 'error';

export interface DeviceSupport {
  apiPresent: boolean;
  chromeMajor: number | null;
  isMobile: boolean;
  availability: 'unavailable' | 'downloadable' | 'downloading' | 'available' | 'unknown';
  reason: string | null;
}

export interface DeviceState {
  phase: DevicePhase;
  /** 0..1 while downloading. */
  progress: number;
  support: DeviceSupport | null;
  error: string | null;
}

let state: DeviceState = { phase: 'idle', progress: 0, support: null, error: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<DeviceState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const getDeviceState = () => state;
export const useDeviceState = () => useSyncExternalStore(subscribe, getDeviceState, getDeviceState);

const initialized = new Set<string>();
export const isDeviceInitialized = (key: string) => initialized.has(key);

export function detectBrowser(ua = navigator.userAgent): { chromeMajor: number | null; isMobile: boolean } {
  const m = /Chrome\/(\d+)/.exec(ua);
  const isChromium = !!m && !/Edg\/|OPR\//.test(ua);
  return { chromeMajor: isChromium && m ? Number(m[1]) : null, isMobile: /Android|iPhone|iPad|Mobile/i.test(ua) };
}

/**
 * Compatibility HINT only. The authoritative answer about where a request ran is always
 * `response.inferenceSource` from Firebase AI Logic — never this check.
 */
export async function checkDeviceSupport(): Promise<DeviceSupport> {
  const { chromeMajor, isMobile } = detectBrowser();
  if (isMobile) {
    return { apiPresent: false, chromeMajor, isMobile, availability: 'unavailable', reason: 'On-device Gemini Nano is not supported in mobile browsers. Cloud AI (if permitted) and offline drafts still work.' };
  }
  if (chromeMajor === null || chromeMajor < 139) {
    return { apiPresent: false, chromeMajor, isMobile, availability: 'unavailable', reason: 'On-device AI needs desktop Chrome 139 or later.' };
  }
  const lm = globalThis.LanguageModel;
  if (!lm) {
    return { apiPresent: false, chromeMajor, isMobile, availability: 'unavailable', reason: 'This Chrome does not expose the built-in Prompt API. Check chrome://flags and your hardware requirements.' };
  }
  try {
    const availability = await lm.availability({
      expectedInputs: [{ type: 'text', languages: ['en'] }],
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
    });
    return { apiPresent: true, chromeMajor, isMobile, availability, reason: availability === 'unavailable' ? 'This device cannot run the local model (hardware, storage or policy).' : null };
  } catch {
    return { apiPresent: true, chromeMajor, isMobile, availability: 'unknown', reason: null };
  }
}

export async function refreshDeviceSupport(): Promise<void> {
  set({ phase: 'checking', error: null });
  const support = await checkDeviceSupport();
  const phase: DevicePhase =
    support.availability === 'unavailable' ? 'unsupported'
    : support.availability === 'available' ? (state.phase === 'ready' ? 'ready' : 'downloadable')
    : support.availability === 'downloading' ? 'downloading'
    : 'downloadable';
  set({ support, phase: state.phase === 'ready' ? 'ready' : phase });
}

/**
 * Initialize the local model. MUST be called from a user gesture (button click) — Chrome rejects a download otherwise.
 * `getModel` returns the exact GenerativeModel instance that will later serve extraction requests.
 */
export async function setupDeviceModel(modelKey: string, getModel: () => Promise<{ initializeDeviceModel(cb?: (p: number) => void): Promise<void> }>): Promise<void> {
  set({ phase: 'initializing', progress: 0, error: null });
  try {
    const model = await getModel();
    await model.initializeDeviceModel((p) => set({ phase: 'downloading', progress: Math.max(0, Math.min(1, p)) }));
    initialized.add(modelKey);
    set({ phase: 'ready', progress: 1 });
  } catch (e) {
    set({ phase: 'error', error: e instanceof Error && e.message ? 'Local model setup failed. Details: ' + e.message.slice(0, 200) : 'Local model setup failed.' });
  }
}

export function markInitialized(key: string) {
  initialized.add(key);
  if (state.phase !== 'ready') set({ phase: 'ready', progress: 1 });
}
