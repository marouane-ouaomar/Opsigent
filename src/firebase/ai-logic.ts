/**
 * Firebase AI Logic (hybrid inference). This module is ONLY loaded through dynamic import() so the AI SDK stays
 * out of the initial route bundle. All cloud calls go through Firebase AI Logic — there is no direct Gemini API key.
 */
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  Schema,
  type GenerativeModel,
  type AI,
} from 'firebase/ai';
import { app } from './config';
import { getAppCheckStatus } from './app-check';
import { AiError } from '@/services/ai/errors';
import { extractionJsonSchema } from '@/schemas/extraction';

export { InferenceMode, InferenceSource };

let ai: AI | null = null;
export function getAi(): AI {
  const s = getAppCheckStatus();
  if (s.state !== 'active' && s.state !== 'debug') {
    // App Check must be initialized before any AI Logic request.
    throw new AiError('app-check', s.detail);
  }
  ai ??= getAI(app, { backend: new GoogleAIBackend() });
  return ai;
}

const cloudExtractionSchema = () =>
  Schema.object({
    properties: {
      summary: Schema.string(),
      incidents: Schema.array({
        items: Schema.object({
          properties: {
            description: Schema.string(),
            asset: Schema.string({ nullable: true }),
            severity: Schema.enumString({ enum: ['low', 'medium', 'high', 'unknown'] }),
            evidence: Schema.string(),
          },
        }),
      }),
      actionsTaken: Schema.array({
        items: Schema.object({ properties: { description: Schema.string(), evidence: Schema.string() } }),
      }),
      unresolvedItems: Schema.array({
        items: Schema.object({
          properties: {
            description: Schema.string(),
            suggestedPriority: Schema.enumString({ enum: ['low', 'medium', 'high', 'unknown'] }),
            evidence: Schema.string(),
          },
        }),
      }),
      nextShiftInstructions: Schema.array({ items: Schema.string() }),
      missingInformation: Schema.array({ items: Schema.string() }),
    },
  });

const cloudInsightSchema = () =>
  Schema.object({
    properties: {
      executiveSummary: Schema.string(),
      insights: Schema.array({
        items: Schema.object({
          properties: {
            title: Schema.string(),
            kind: Schema.enumString({
              enum: ['recurring_equipment_issue', 'unresolved_across_shifts', 'repeated_blocker', 'pattern_to_investigate', 'summary'],
            }),
            observedFacts: Schema.array({ items: Schema.string() }),
            interpretation: Schema.string(),
            sourceHandoverIds: Schema.array({ items: Schema.string() }),
            assets: Schema.array({ items: Schema.string() }),
          },
        }),
      }),
    },
  });

const onDeviceCreateOptions = {
  expectedInputs: [{ type: 'text' as const, languages: ['en'] }],
  expectedOutputs: [{ type: 'text' as const, languages: ['en'] }],
};

const models = new Map<string, GenerativeModel>();

/** Handover extraction: PREFER_ON_DEVICE (cloud fallback) or ONLY_ON_DEVICE (strict local). */
export function getExtractionModel(mode: 'prefer_on_device' | 'only_on_device', cloudModelId: string): GenerativeModel {
  const cacheKey = `extract:${mode}:${cloudModelId}`;
  const cached = models.get(cacheKey);
  if (cached) return cached;
  const model = getGenerativeModel(getAi(), {
    mode: mode === 'prefer_on_device' ? InferenceMode.PREFER_ON_DEVICE : InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: onDeviceCreateOptions,
      promptOptions: { responseConstraint: extractionJsonSchema },
    },
    inCloudParams: {
      model: cloudModelId,
      generationConfig: { responseMimeType: 'application/json', responseSchema: cloudExtractionSchema(), temperature: 0.1 },
    },
  });
  models.set(cacheKey, model);
  return model;
}

/** Cross-shift manager insights: ONLY_IN_CLOUD. */
export function getInsightsModel(cloudModelId: string): GenerativeModel {
  const cacheKey = `insights:${cloudModelId}`;
  const cached = models.get(cacheKey);
  if (cached) return cached;
  const model = getGenerativeModel(getAi(), {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: {
      model: cloudModelId,
      generationConfig: { responseMimeType: 'application/json', responseSchema: cloudInsightSchema(), temperature: 0.2 },
    },
  });
  models.set(cacheKey, model);
  return model;
}
