import { z } from 'zod';

/** What we ask the cloud model to return. Counts/statistics are NEVER requested from the model. */
export const insightKinds = [
  'recurring_equipment_issue',
  'unresolved_across_shifts',
  'repeated_blocker',
  'pattern_to_investigate',
  'summary',
] as const;

export const insightItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  kind: z.enum(insightKinds),
  observedFacts: z.array(z.string().trim().min(1).max(600)).max(12),
  interpretation: z.string().trim().max(1200).default(''),
  sourceHandoverIds: z.array(z.string().min(1)).min(1).max(40),
  assets: z.array(z.string().trim().max(200)).max(10).default([]),
});

export const insightResponseSchema = z.object({
  executiveSummary: z.string().trim().max(2500).default(''),
  insights: z.array(insightItemSchema).max(12).default([]),
});

export type InsightItem = z.infer<typeof insightItemSchema>;
export type InsightResponse = z.infer<typeof insightResponseSchema>;

export class InsightParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InsightParseError';
  }
}

export interface ParsedInsights {
  executiveSummary: string;
  insights: InsightItem[];
  /** Titles of insights that cited at least one handover ID that was not in the provided context. */
  titlesWithInventedIds: string[];
}

export function parseInsightResponse(raw: string, allowedHandoverIds: ReadonlySet<string>): ParsedInsights {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  let json: unknown;
  try {
    json = JSON.parse(cleaned);
  } catch {
    throw new InsightParseError('The model did not return valid JSON.');
  }
  const parsed = insightResponseSchema.safeParse(json);
  if (!parsed.success) throw new InsightParseError('The model response did not match the expected structure.');

  // Evidence linking: strip any cited ID the model invented; drop insights left with no real source.
  const titlesWithInventedIds: string[] = [];
  const insights = parsed.data.insights.flatMap((item) => {
    const valid = item.sourceHandoverIds.filter((id) => allowedHandoverIds.has(id));
    if (valid.length !== item.sourceHandoverIds.length) titlesWithInventedIds.push(item.title);
    return valid.length ? [{ ...item, sourceHandoverIds: [...new Set(valid)] }] : [];
  });
  return { executiveSummary: parsed.data.executiveSummary, insights, titlesWithInventedIds };
}
