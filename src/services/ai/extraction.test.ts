import { beforeEach, describe, expect, it, vi } from 'vitest';

const generateContent = vi.fn();
const initializeDeviceModel = vi.fn();
const getExtractionModel = vi.fn(() => ({ generateContent, initializeDeviceModel }));

// The SDK constants are lowercase strings in firebase/ai; mirror that here.
vi.mock('@/firebase/ai-logic', () => ({
  getExtractionModel: (...a: unknown[]) => getExtractionModel(...(a as [])),
  InferenceSource: { ON_DEVICE: 'on_device', IN_CLOUD: 'in_cloud' },
}));

import { extractHandover, type ExtractionRequest } from './extraction';
import { AiError } from './errors';

const note = 'Equipment A stopped twice. I replaced the filter.';
const payload = JSON.stringify({
  summary: 's',
  incidents: [{ description: 'stopped', asset: 'Equipment A', severity: 'unknown', evidence: 'Equipment A stopped twice' }],
  actionsTaken: [{ description: 'replaced filter', evidence: 'I replaced the filter' }],
  unresolvedItems: [], nextShiftInstructions: [], missingInformation: [],
});
const respond = (inferenceSource: string | undefined, text = payload) => generateContent.mockResolvedValue({ response: { inferenceSource, text: () => text } });

const req = (over: Partial<ExtractionRequest> = {}): ExtractionRequest => ({
  note, teamName: 'T', shiftName: 'S', assetName: null, mode: 'prefer_on_device', cloudFallbackPermitted: true, cloudModelId: 'm', promptVersion: 'v1', ...over,
});

beforeEach(() => { generateContent.mockReset(); initializeDeviceModel.mockReset().mockResolvedValue(undefined); });

describe('extractHandover — reported inference source', () => {
  it('reports ON_DEVICE exactly as the SDK says', async () => {
    respond('on_device');
    expect((await extractHandover(req())).source).toBe('on_device');
  });
  it('reports IN_CLOUD exactly as the SDK says', async () => {
    respond('in_cloud');
    expect((await extractHandover(req())).source).toBe('in_cloud');
  });
  it('reports "unknown" (never a guess) when the SDK does not report a source', async () => {
    respond(undefined);
    expect((await extractHandover(req())).source).toBe('unknown');
  });
});

describe('extractHandover — privacy and validation', () => {
  it('discards a cloud result when cloud fallback is NOT permitted', async () => {
    respond('in_cloud');
    await expect(extractHandover(req({ mode: 'only_on_device', cloudFallbackPermitted: false }))).rejects.toMatchObject({ code: 'cloud-disabled' });
  });
  it('accepts an on-device result in local-only mode', async () => {
    respond('on_device');
    const out = await extractHandover(req({ mode: 'only_on_device', cloudFallbackPermitted: false }));
    expect(out.source).toBe('on_device');
  });
  it('fails with a clear error in local-only mode when the local model cannot start', async () => {
    initializeDeviceModel.mockRejectedValue(new Error('not available'));
    // Fresh model id => fresh (uninitialized) cache key; the initialized-set is module-level state.
    await expect(extractHandover(req({ mode: 'only_on_device', cloudFallbackPermitted: false, cloudModelId: 'fresh-model' }))).rejects.toMatchObject({ code: 'on-device-unavailable' });
    expect(generateContent).not.toHaveBeenCalled();
  });
  it('still tries the request (cloud fallback) when local init fails in prefer mode', async () => {
    initializeDeviceModel.mockRejectedValue(new Error('not available'));
    respond('in_cloud');
    expect((await extractHandover(req({ cloudModelId: 'fresh-model-2' }))).source).toBe('in_cloud');
  });
  it('rejects malformed model output with an invalid-output error', async () => {
    respond('in_cloud', 'definitely not json');
    const err = await extractHandover(req()).catch((e) => e);
    expect(err).toBeInstanceOf(AiError);
    expect(err.code).toBe('invalid-output');
  });
  it('flags evidence that is not in the original note', async () => {
    respond('in_cloud', JSON.stringify({ summary: 's', incidents: [{ description: 'x', asset: 'Pump 9', severity: 'high', evidence: 'Pump 9 caught fire' }] }));
    const out = await extractHandover(req());
    expect(out.flags.unverifiedEvidence).toContain('incidents.0');
    expect(out.flags.unverifiedAssets).toContain('incidents.0.asset');
  });
});
