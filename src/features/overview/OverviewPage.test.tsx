import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ role: 'admin' as 'admin' | 'worker' }));

vi.mock('@/app/OrgProvider', () => ({
  useOrg: () => ({
    org: { id: 'o1', name: 'Northstar' },
    member: { uid: 'u1', displayName: 'Ada Tester', role: h.role, teamId: 't1' },
    members: [], teams: [], assets: [], shifts: [],
  }),
}));
vi.mock('@/hooks/useRuntimeConfig', () => ({ useRuntimeConfig: () => ({ managerInsightsEnabled: true }) }));

const task = { id: 't1', title: 'Inspect Equipment A', priority: 'high', status: 'blocked', teamName: 'Maintenance', assigneeName: null, dueDate: null };
const incident = { id: 'i1', title: 'Equipment A stoppage', severity: 'high', status: 'reported', teamName: 'Line A', safetyRelated: false, assigneeName: null };
const later = <T,>(cb: (v: T) => void, v: T) => { queueMicrotask(() => cb(v)); return () => undefined; };

vi.mock('@/services/data/tasks', () => ({ subscribeTasks: (_o: string, _f: unknown, _n: number, cb: (v: unknown[]) => void) => later(cb, [task]) }));
vi.mock('@/services/data/incidents', () => ({ subscribeIncidents: (_o: string, _f: unknown, _n: number, cb: (v: unknown[]) => void) => later(cb, [incident]) }));
vi.mock('@/services/data/handovers', () => ({ subscribeRecentHandovers: (_o: string, _n: number, cb: (v: unknown[]) => void) => later(cb, []), countHandovers: async () => 0 }));
vi.mock('@/services/data/activity', () => ({ subscribeActivity: (_o: string, _n: number, cb: (v: unknown[]) => void) => later(cb, []) }));
vi.mock('@/services/data/insights', () => ({ subscribeInsights: (_o: string, _n: number, cb: (v: unknown[]) => void) => later(cb, []) }));
vi.mock('@/components/dashboard/AssetChart', () => ({ default: () => null }));

import OverviewPage from './OverviewPage';

const Where = () => <output data-testid="where">{useLocation().search}</output>;
const renderPage = (url = '/') => render(<MemoryRouter initialEntries={[url]}><OverviewPage /><Where /></MemoryRouter>);

beforeEach(() => { h.role = 'admin'; });

describe('Overview tabs', () => {
  it('shows five tabs for managers and four for workers (no AI insights)', async () => {
    renderPage();
    expect(screen.getAllByRole('tab').map((t) => t.textContent?.replace(/\d+$/, ''))).toEqual(['Summary', 'Handovers', 'Work', 'Activity', 'Insights']);
  });
  it('hides the insights tab from workers', () => {
    h.role = 'worker';
    renderPage();
    expect(screen.queryByRole('tab', { name: /insights/i })).toBeNull();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
  });
  it('starts on Summary and shows only that tab’s content', async () => {
    renderPage();
    expect(screen.getByRole('tab', { name: 'Summary' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Needs attention')).toBeInTheDocument();
    expect(screen.queryByText('Recently completed')).toBeNull();
    expect(screen.queryByText('Recent activity')).toBeNull();
  });
  it('switches tabs and keeps the choice in the URL', async () => {
    renderPage();
    fireEvent.mouseDown(screen.getByRole('tab', { name: /^Work/ }), { button: 0 });
    fireEvent.click(screen.getByRole('tab', { name: /^Work/ }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('?tab=work'));
    expect(await screen.findByText(/Tasks \(1\)/)).toBeInTheDocument();
  });
  it('restores the tab from the URL and ignores unknown values', () => {
    const { unmount } = renderPage('/?tab=activity');
    expect(screen.getByRole('tab', { name: 'Activity' })).toHaveAttribute('aria-selected', 'true');
    unmount();
    renderPage('/?tab=bogus');
    expect(screen.getByRole('tab', { name: 'Summary' })).toHaveAttribute('aria-selected', 'true');
  });
  it('always shows the glance layer: handover status, counts and safety alert', async () => {
    renderPage();
    expect(screen.getByText('Shift handover')).toBeInTheDocument();
    expect(await screen.findByText('Open incidents')).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Overview sections' })).toBeInTheDocument();
  });
});
