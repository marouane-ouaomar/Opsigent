import { z } from 'zod';

/**
 * Structured handover extraction. AI output is UNTRUSTED: every response is validated with this
 * schema, then checked deterministically against the original note (see verifyExtraction).
 */
export const severitySchema = z.enum(['low', 'medium', 'high', 'unknown']);
export const prioritySchema = z.enum(['low', 'medium', 'high', 'unknown']);

const text = z.string().trim().min(1).max(1200);
const evidence = z.string().trim().max(1200).default('');

export const extractedIncidentSchema = z.object({
  description: text,
  asset: z.string().trim().max(200).nullable().default(null),
  severity: severitySchema.default('unknown'),
  evidence,
});
export const extractedActionSchema = z.object({ description: text, evidence });
export const extractedUnresolvedSchema = z.object({
  description: text,
  suggestedPriority: prioritySchema.default('unknown'),
  evidence,
});

export const extractionSchema = z.object({
  summary: z.string().trim().max(2000).default(''),
  incidents: z.array(extractedIncidentSchema).max(30).default([]),
  actionsTaken: z.array(extractedActionSchema).max(30).default([]),
  unresolvedItems: z.array(extractedUnresolvedSchema).max(30).default([]),
  nextShiftInstructions: z.array(text).max(30).default([]),
  missingInformation: z.array(text).max(30).default([]),
});

export type Extraction = z.infer<typeof extractionSchema>;
export type ExtractedIncident = z.infer<typeof extractedIncidentSchema>;
export type ExtractedAction = z.infer<typeof extractedActionSchema>;
export type ExtractedUnresolved = z.infer<typeof extractedUnresolvedSchema>;

export const emptyExtraction = (): Extraction => ({
  summary: '',
  incidents: [],
  actionsTaken: [],
  unresolvedItems: [],
  nextShiftInstructions: [],
  missingInformation: [],
});

export class ExtractionParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExtractionParseError';
  }
}

/** Parse raw model text (JSON, optionally fenced) into a validated Extraction. Throws ExtractionParseError. */
export function parseExtraction(raw: string): Extraction {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  let json: unknown;
  try {
    json = JSON.parse(cleaned);
  } catch {
    throw new ExtractionParseError('The model did not return valid JSON.');
  }
  const result = extractionSchema.safeParse(json);
  if (!result.success) {
    throw new ExtractionParseError('The model response did not match the expected structure.');
  }
  return result.data;
}

const norm = (s: string) =>
  s.toLowerCase().replace(/[\s\u00a0]+/g, ' ').replace(/[“”"'’‘]/g, '').trim();

export interface VerificationFlags {
  /** Paths like "incidents.0" whose evidence quote was not found in the original note. */
  unverifiedEvidence: string[];
  /** Paths like "incidents.0.asset" whose asset name never appears in the note. */
  unverifiedAssets: string[];
}

/**
 * Deterministic anti-hallucination check. A quoted `evidence` string must appear in the original note
 * (whitespace/case-insensitive). Items that fail are flagged for the worker, never silently trusted.
 */
export function verifyExtraction(note: string, ex: Extraction): VerificationFlags {
  const n = norm(note);
  const flags: VerificationFlags = { unverifiedEvidence: [], unverifiedAssets: [] };
  const check = (path: string, ev: string) => {
    if (!ev || !n.includes(norm(ev))) flags.unverifiedEvidence.push(path);
  };
  ex.incidents.forEach((i, idx) => {
    check(`incidents.${idx}`, i.evidence);
    if (i.asset && !n.includes(norm(i.asset))) flags.unverifiedAssets.push(`incidents.${idx}.asset`);
  });
  ex.actionsTaken.forEach((a, idx) => check(`actionsTaken.${idx}`, a.evidence));
  ex.unresolvedItems.forEach((u, idx) => check(`unresolvedItems.${idx}`, u.evidence));
  return flags;
}

/** Plain JSON Schema used as the on-device `responseConstraint` (Prompt API). */
export const extractionJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'incidents', 'actionsTaken', 'unresolvedItems', 'nextShiftInstructions', 'missingInformation'],
  properties: {
    summary: { type: 'string' },
    incidents: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['description', 'asset', 'severity', 'evidence'],
        properties: {
          description: { type: 'string' },
          asset: { type: ['string', 'null'] },
          severity: { type: 'string', enum: ['low', 'medium', 'high', 'unknown'] },
          evidence: { type: 'string' },
        },
      },
    },
    actionsTaken: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['description', 'evidence'],
        properties: { description: { type: 'string' }, evidence: { type: 'string' } },
      },
    },
    unresolvedItems: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['description', 'suggestedPriority', 'evidence'],
        properties: {
          description: { type: 'string' },
          suggestedPriority: { type: 'string', enum: ['low', 'medium', 'high', 'unknown'] },
          evidence: { type: 'string' },
        },
      },
    },
    nextShiftInstructions: { type: 'array', items: { type: 'string' } },
    missingInformation: { type: 'array', items: { type: 'string' } },
  },
} as const;
