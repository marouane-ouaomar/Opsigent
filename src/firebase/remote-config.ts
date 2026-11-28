import { fetchAndActivate, getRemoteConfig, getValue, type RemoteConfig } from 'firebase/remote-config';
import { app, isFirebaseConfigured, useEmulators } from './config';

export interface RuntimeConfig {
  cloudAiEnabled: boolean;
  onDeviceAiEnabled: boolean;
  managerInsightsEnabled: boolean;
  extractionPromptVersion: string;
  insightsPromptVersion: string;
  maxInputLength: number;
  cloudModelId: string;
}

/** Safe local defaults. No secrets belong here or in the Remote Config console. */
export const defaultRuntimeConfig: RuntimeConfig = {
  cloudAiEnabled: true,
  onDeviceAiEnabled: true,
  managerInsightsEnabled: true,
  extractionPromptVersion: 'extract-v1',
  insightsPromptVersion: 'insights-v1',
  maxInputLength: 6000,
  // Verify this against the currently documented Firebase AI Logic model list; override from Remote Config without a redeploy.
  cloudModelId: 'gemini-3.6-flash',
};

let rc: RemoteConfig | null = null;
let current: RuntimeConfig = { ...defaultRuntimeConfig };

export const getRuntimeConfig = () => current;

export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  if (!isFirebaseConfigured || useEmulators) return current;
  try {
    rc ??= getRemoteConfig(app);
    rc.settings.minimumFetchIntervalMillis = import.meta.env.DEV ? 0 : 60 * 60 * 1000;
    rc.defaultConfig = {
      cloud_ai_enabled: defaultRuntimeConfig.cloudAiEnabled,
      on_device_ai_enabled: defaultRuntimeConfig.onDeviceAiEnabled,
      manager_insights_enabled: defaultRuntimeConfig.managerInsightsEnabled,
      extraction_prompt_version: defaultRuntimeConfig.extractionPromptVersion,
      insights_prompt_version: defaultRuntimeConfig.insightsPromptVersion,
      max_input_length: defaultRuntimeConfig.maxInputLength,
      cloud_model_id: defaultRuntimeConfig.cloudModelId,
    };
    await fetchAndActivate(rc);
    const max = getValue(rc, 'max_input_length').asNumber();
    current = {
      cloudAiEnabled: getValue(rc, 'cloud_ai_enabled').asBoolean(),
      onDeviceAiEnabled: getValue(rc, 'on_device_ai_enabled').asBoolean(),
      managerInsightsEnabled: getValue(rc, 'manager_insights_enabled').asBoolean(),
      extractionPromptVersion: getValue(rc, 'extraction_prompt_version').asString() || defaultRuntimeConfig.extractionPromptVersion,
      insightsPromptVersion: getValue(rc, 'insights_prompt_version').asString() || defaultRuntimeConfig.insightsPromptVersion,
      maxInputLength: max > 200 && max <= 8000 ? max : defaultRuntimeConfig.maxInputLength,
      cloudModelId: getValue(rc, 'cloud_model_id').asString() || defaultRuntimeConfig.cloudModelId,
    };
  } catch {
    /* keep defaults — Remote Config is optional */
  }
  return current;
}
