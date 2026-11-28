import { useMemo } from 'react';
import { useOrg } from '@/app/OrgProvider';
import { useOnline } from './useOnline';
import { useRuntimeConfig } from './useRuntimeConfig';
import { explainCloudBlock, resolveExtractionMode, cloudPermitted } from '@/lib/aiPolicy';

export function useAiPolicy() {
  const { org, profile } = useOrg();
  const cfg = useRuntimeConfig();
  const online = useOnline();
  return useMemo(() => {
    const input = {
      preference: profile.aiPreference, orgAllowsCloud: org.cloudAiAllowed, userConsentedToCloud: profile.cloudAiConsent,
      remoteCloudEnabled: cfg.cloudAiEnabled, remoteOnDeviceEnabled: cfg.onDeviceAiEnabled, online,
    };
    return {
      cfg, online, input,
      extraction: resolveExtractionMode(input),
      cloudPermitted: cloudPermitted(input),
      cloudBlockedReason: explainCloudBlock(input),
    };
  }, [org.cloudAiAllowed, profile.aiPreference, profile.cloudAiConsent, cfg, online]);
}
