/**
 * Pure policy: decides which Firebase AI Logic inference mode a request may use.
 * Cloud processing needs ALL of: organization policy, the user's explicit consent, and the Remote Config kill switch.
 */
export type AiPreference = 'hybrid' | 'local-only';
export type ExtractionMode = 'prefer_on_device' | 'only_on_device';

export interface PolicyInput {
  preference: AiPreference;
  orgAllowsCloud: boolean;
  userConsentedToCloud: boolean;
  remoteCloudEnabled: boolean;
  remoteOnDeviceEnabled: boolean;
  online: boolean;
}

export type PolicyResult =
  | { allowed: true; mode: ExtractionMode; cloudFallbackPermitted: boolean }
  | { allowed: false; reason: 'ai-disabled' | 'offline-needs-device' };

export function cloudPermitted(p: Pick<PolicyInput, 'orgAllowsCloud' | 'userConsentedToCloud' | 'remoteCloudEnabled'>): boolean {
  return p.orgAllowsCloud && p.userConsentedToCloud && p.remoteCloudEnabled;
}

export function resolveExtractionMode(p: PolicyInput): PolicyResult {
  const cloudOk = p.preference === 'hybrid' && cloudPermitted(p) && p.online;
  if (cloudOk) {
    // PREFER_ON_DEVICE: Chrome's local model first, cloud only if local inference is unavailable.
    return { allowed: true, mode: 'prefer_on_device', cloudFallbackPermitted: true };
  }
  if (!p.remoteOnDeviceEnabled) return { allowed: false, reason: 'ai-disabled' };
  // Cloud not permitted (privacy choice, org policy, kill switch) or offline: strictly local.
  return { allowed: true, mode: 'only_on_device', cloudFallbackPermitted: false };
}

export function explainCloudBlock(p: Pick<PolicyInput, 'preference' | 'orgAllowsCloud' | 'userConsentedToCloud' | 'remoteCloudEnabled'>): string | null {
  if (!p.remoteCloudEnabled) return 'Cloud AI is currently turned off for the whole app.';
  if (!p.orgAllowsCloud) return 'Your organization administrator has not allowed cloud AI processing.';
  if (!p.userConsentedToCloud) return 'You have not agreed to cloud processing, so notes stay on this device.';
  if (p.preference === 'local-only') return 'You chose local-only processing.';
  return null;
}
