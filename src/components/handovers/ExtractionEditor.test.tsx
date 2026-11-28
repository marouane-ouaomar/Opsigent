import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ExtractionEditor } from './ExtractionEditor';
import { InferenceBadge } from '@/components/ai/InferenceBadge';
import { emptyExtraction, type Extraction } from '@/schemas/extraction';

const base = (): Extraction => ({
  ...emptyExtraction(),
  summary: 'Equipment A stopped',
  incidents: [{ description: 'Stopped twice', asset: 'Equipment A', severity: 'unknown', evidence: 'stopped twice' }],
  unresolvedItems: [{ description: 'Inspection pending', suggestedPriority: 'unknown', evidence: 'invented quote' }],
});

describe('ExtractionEditor', () => {
  it('lets the worker edit a field and reports the change', () => {
    const onChange = vi.fn();
    render(<ExtractionEditor value={base()} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Incident 1 description'), { target: { value: 'Stopped three times' } });
    expect(onChange.mock.calls[0]?.[0].incidents[0].description).toBe('Stopped three times');
  });
  it('lets the worker remove an AI-suggested item', () => {
    const onChange = vi.fn();
    render(<ExtractionEditor value={base()} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove unresolved item 1' }));
    expect(onChange.mock.calls[0]?.[0].unresolvedItems).toHaveLength(0);
  });
  it('lets the worker add items the AI missed', () => {
    const onChange = vi.fn();
    render(<ExtractionEditor value={base()} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /add action/i }));
    expect(onChange.mock.calls[0]?.[0].actionsTaken).toHaveLength(1);
  });
  it('highlights evidence that was not found in the note', () => {
    render(<ExtractionEditor value={base()} onChange={() => undefined} flags={{ unverifiedEvidence: ['unresolvedItems.0'], unverifiedAssets: [] }} />);
    expect(screen.getAllByText(/not found in note/i)).toHaveLength(1);
  });
  it('is read-only for confirmed records (no remove or add controls)', () => {
    render(<ExtractionEditor value={base()} onChange={() => undefined} readOnly />);
    expect(screen.queryByRole('button', { name: /remove/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /add/i })).toBeNull();
    expect(screen.getByLabelText('Incident 1 description')).toHaveAttribute('readonly');
  });
});

describe('InferenceBadge', () => {
  it.each([
    ['on_device', 'On-device'], ['in_cloud', 'Cloud'], ['unknown', 'Route not reported'], [null, 'No AI'],
  ] as const)('renders %s as "%s"', (src, text) => {
    render(<InferenceBadge source={src} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});
