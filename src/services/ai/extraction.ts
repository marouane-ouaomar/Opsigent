import { AiError, toAiError } from './errors';
import { buildExtractionPrompt } from './prompts';
import { isDeviceInitialized, markInitialized } from './deviceModel';
import { parseExtraction, verifyExtraction, type Extraction, type VerificationFlags } from '@/schemas/extraction';
import type { ExtractionMode } from '@/lib/aiPolicy';

export type ReportedSource = 'on_device' | 'in_cloud' | 'unknown';

export interface ExtractionRequest {
  note: string;
  teamName: string;
  shiftName: string;
  assetName: string | null;
  mode: ExtractionMode;
  cloudFallbackPermitted: boolean;
  cloudModelId: string;
  promptVersion: string;
}
export interface ExtractionOutcome {
  extraction: Extraction;
  flags: VerificationFlags;
  /** The route REPORTED by Firebase AI Logic (response.inferenceSource). 'unknown' if the SDK did not report one. */
  source: ReportedSource;
  promptVersion: string;
}

export const modelKeyFor = (mode: ExtractionMode, cloudModelId: string) => `extract:${mode}:${cloudModelId}`;

/** Handover extraction via Firebase AI Logic hybrid inference. Output is validated and verified, never trusted. */
export async function extractHandover(req: ExtractionRequest): Promise<ExtractionOutcome> {
  try {
    const logic = await import('@/firebase/ai-logic');
    const model = logic.getExtractionModel(req.mode, req.cloudModelId);
    const key = modelKeyFor(req.mode, req.cloudModelId);

    // Best-effort: create the local session on this user-initiated request if setup hasn't run in this page session.
    if (!isDeviceInitialized(key)) {
      try {
        await model.initializeDeviceModel();
        markInitialized(key);
      } catch (e) {
        if (req.mode === 'only_on_device') {
          throw new AiError('on-device-unavailable', 'On-device AI is not ready. Open AI setup to download the local model, or allow cloud processing in Settings.');
        }
        void e; // PREFER_ON_DEVICE: the SDK will fall back to the cloud model.
      }
    }

    const result = await model.generateContent(buildExtractionPrompt(req.note, req));
    const reported = result.response.inferenceSource;
    const source: ReportedSource =
      reported === logic.InferenceSource.ON_DEVICE ? 'on_device' : reported === logic.InferenceSource.IN_CLOUD ? 'in_cloud' : 'unknown';

    if (source === 'in_cloud' && !req.cloudFallbackPermitted) {
      // Defence in depth: policy said local-only. Discard the result rather than present it as compliant.
      throw new AiError('cloud-disabled', 'The request was processed in the cloud although cloud processing is not permitted. The result was discarded.');
    }

    let extraction: Extraction;
    try {
      extraction = parseExtraction(result.response.text());
    } catch {
      throw new AiError('invalid-output', 'The AI response could not be validated. Fill in the fields manually or try again.');
    }
    return { extraction, flags: verifyExtraction(req.note, extraction), source, promptVersion: req.promptVersion };
  } catch (e) {
    throw toAiError(e);
  }
}
