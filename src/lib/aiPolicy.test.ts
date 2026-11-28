import { describe, expect, it } from 'vitest';
import { resolveExtractionMode, type PolicyInput } from './aiPolicy';

const base: PolicyInput = {
  preference: 'hybrid', orgAllowsCloud: true, userConsentedToCloud: true,
  remoteCloudEnabled: true, remoteOnDeviceEnabled: true, online: true,
};

describe('resolveExtractionMode', () => {
  it('prefers on-device with cloud fallback when everything is permitted', () => {
    expect(resolveExtractionMode(base)).toEqual({ allowed: true, mode: 'prefer_on_device', cloudFallbackPermitted: true });
  });
  it('never permits cloud fallback without user consent', () => {
    const r = resolveExtractionMode({ ...base, userConsentedToCloud: false });
    expect(r).toEqual({ allowed: true, mode: 'only_on_device', cloudFallbackPermitted: false });
  });
  it('respects the org policy', () => {
    expect(resolveExtractionMode({ ...base, orgAllowsCloud: false })).toMatchObject({ mode: 'only_on_device', cloudFallbackPermitted: false });
  });
  it('respects the local-only preference', () => {
    expect(resolveExtractionMode({ ...base, preference: 'local-only' })).toMatchObject({ mode: 'only_on_device' });
  });
  it('respects the Remote Config kill switch', () => {
    expect(resolveExtractionMode({ ...base, remoteCloudEnabled: false })).toMatchObject({ mode: 'only_on_device' });
  });
  it('goes strictly local while offline', () => {
    expect(resolveExtractionMode({ ...base, online: false })).toMatchObject({ mode: 'only_on_device', cloudFallbackPermitted: false });
  });
  it('blocks AI entirely when on-device is disabled and cloud is not permitted', () => {
    expect(resolveExtractionMode({ ...base, userConsentedToCloud: false, remoteOnDeviceEnabled: false })).toEqual({ allowed: false, reason: 'ai-disabled' });
  });
});
