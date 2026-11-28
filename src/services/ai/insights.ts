import { AiError, toAiError } from './errors';
import { buildInsightsPrompt } from './prompts';
import { parseInsightResponse, InsightParseError, type ParsedInsights } from '@/schemas/insight';
import type { Handover, InsightFacts } from '@/types/domain';
import type { ReportedSource } from './extraction';

export interface InsightOutcome {
  parsed: ParsedInsights;
  source: ReportedSource;
  modelId: string;
  promptVersion: string;
}

/** Cross-shift intelligence via Firebase AI Logic, InferenceMode.ONLY_IN_CLOUD. */
export async function generateCrossShiftInsights(args: {
  handovers: Handover[];
  facts: InsightFacts;
  modelId: string;
  promptVersion: string;
}): Promise<InsightOutcome> {
  if (!args.handovers.length) throw new AiError('unknown', 'Select at least one confirmed handover to analyze.');
  try {
    const logic = await import('@/firebase/ai-logic');
    const model = logic.getInsightsModel(args.modelId);
    const result = await model.generateContent(buildInsightsPrompt(args.handovers, args.facts));
    const reported = result.response.inferenceSource;
    const source: ReportedSource =
      reported === logic.InferenceSource.IN_CLOUD ? 'in_cloud' : reported === logic.InferenceSource.ON_DEVICE ? 'on_device' : 'unknown';
    try {
      const parsed = parseInsightResponse(result.response.text(), new Set(args.handovers.map((h) => h.id)));
      return { parsed, source, modelId: args.modelId, promptVersion: args.promptVersion };
    } catch (e) {
      if (e instanceof InsightParseError) throw new AiError('invalid-output', 'The AI response could not be validated. Try again.');
      throw e;
    }
  } catch (e) {
    throw toAiError(e);
  }
}
