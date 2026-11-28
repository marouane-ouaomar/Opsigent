export type AiErrorCode =
  | 'app-check'
  | 'consent-required'
  | 'cloud-disabled'
  | 'on-device-disabled'
  | 'on-device-unavailable'
  | 'offline'
  | 'invalid-output'
  | 'quota'
  | 'permission'
  | 'unknown';

export class AiError extends Error {
  constructor(readonly code: AiErrorCode, message: string) {
    super(message);
    this.name = 'AiError';
  }
}

/** Map an SDK/network error to a safe, user-facing AiError. Never includes prompt content. */
export function toAiError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  const msg = e instanceof Error ? e.message.toLowerCase() : '';
  if (msg.includes('app check') || msg.includes('appcheck') || msg.includes('app-check')) {
    return new AiError('app-check', 'App Check rejected the request. Check the App Check setup in the Firebase console.');
  }
  if (msg.includes('quota') || msg.includes('429') || msg.includes('rate')) {
    return new AiError('quota', 'The AI service is rate-limited right now. Try again in a minute.');
  }
  if (msg.includes('permission') || msg.includes('403') || msg.includes('api has not been used') || msg.includes('not enabled')) {
    return new AiError('permission', 'Firebase AI Logic is not enabled for this project, or access was denied.');
  }
  if (msg.includes('fetch') || msg.includes('network') || msg.includes('offline')) {
    return new AiError('offline', 'The AI service could not be reached. Check your connection.');
  }
  if (msg.includes('on-device') || msg.includes('on device') || msg.includes('languagemodel') || msg.includes('not available')) {
    return new AiError('on-device-unavailable', 'On-device AI is not available in this browser right now.');
  }
  return new AiError('unknown', 'The AI request failed. Your note is unchanged — you can retry or fill the fields in manually.');
}
