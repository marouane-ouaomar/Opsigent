import { Suspense, lazy, useRef } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthProvider';
import { OrgProvider, useOrgContext } from './OrgProvider';
import { ErrorBoundary } from './ErrorBoundary';
import { UpdatePrompt } from './UpdatePrompt';
import { ToastProvider } from '@/components/ui/toast';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorState, ListSkeleton } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/layout/Logo';

const AuthPage = lazy(() => import('@/features/auth/AuthPage'));
const OnboardingPage = lazy(() => import('@/features/organizations/OnboardingPage'));
const OverviewPage = lazy(() => import('@/features/overview/OverviewPage'));
const LivePage = lazy(() => import('@/features/live/LivePage'));
const HandoversPage = lazy(() => import('@/features/handovers/HandoversPage'));
const HandoverNewPage = lazy(() => import('@/features/handovers/HandoverNewPage'));
const HandoverDetailPage = lazy(() => import('@/features/handovers/HandoverDetailPage'));
const DraftsPage = lazy(() => import('@/features/handovers/DraftsPage'));
const TasksPage = lazy(() => import('@/features/tasks/TasksPage'));
const IncidentsPage = lazy(() => import('@/features/incidents/IncidentsPage'));
const IncidentDetailPage = lazy(() => import('@/features/incidents/IncidentDetailPage'));
const InsightsPage = lazy(() => import('@/features/insights/InsightsPage'));
const TeamPage = lazy(() => import('@/features/team/TeamPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));

const Splash = () => (
  <div role="status" aria-label="Loading Opsigent" className="grid min-h-dvh place-items-center"><div className="flex flex-col items-center gap-4"><Logo /><div className="w-48"><ListSkeleton rows={1} /></div></div></div>
);
const PageFallback = () => <div className="py-6"><ListSkeleton rows={4} /></div>;

function RequireAuth() {
  const { user, loading } = useAuth();
  const wasSignedIn = useRef(false);
  if (user) wasSignedIn.current = true;
  if (loading) return <Splash />;
  if (!user) return <Navigate to="/auth" replace state={{ expired: wasSignedIn.current }} />;
  return <OrgProvider><OrgGate /></OrgProvider>;
}

function OrgGate() {
  const { status, error, refresh } = useOrgContext();
  const { signOut } = useAuth();
  if (status === 'loading') return <Splash />;
  if (status === 'error') return <main className="mx-auto max-w-md space-y-4 px-5 py-16"><ErrorState title="Couldn’t load your workspace" body={error ?? 'Try again.'} onRetry={() => void refresh()} /><Button variant="outline" onClick={() => void signOut()}>Sign out</Button></main>;
  if (status === 'needs-onboarding' || status === 'needs-team') return <Suspense fallback={<Splash />}><OnboardingPage /></Suspense>;
  return <Outlet />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <Suspense fallback={<Splash />}>
              <Routes>
                <Route path="/auth" element={<AuthPage />} />
                <Route element={<RequireAuth />}>
                  <Route element={<AppShell />}>
                    <Route index element={<Suspense fallback={<PageFallback />}><OverviewPage /></Suspense>} />
                    <Route path="live" element={<Suspense fallback={<PageFallback />}><LivePage /></Suspense>} />
                    <Route path="handovers" element={<Suspense fallback={<PageFallback />}><HandoversPage /></Suspense>} />
                    <Route path="handovers/new" element={<Suspense fallback={<PageFallback />}><HandoverNewPage /></Suspense>} />
                    <Route path="handovers/drafts" element={<Suspense fallback={<PageFallback />}><DraftsPage /></Suspense>} />
                    <Route path="handovers/:id" element={<Suspense fallback={<PageFallback />}><HandoverDetailPage /></Suspense>} />
                    <Route path="tasks" element={<Suspense fallback={<PageFallback />}><TasksPage /></Suspense>} />
                    <Route path="incidents" element={<Suspense fallback={<PageFallback />}><IncidentsPage /></Suspense>} />
                    <Route path="incidents/:id" element={<Suspense fallback={<PageFallback />}><IncidentDetailPage /></Suspense>} />
                    <Route path="insights" element={<Suspense fallback={<PageFallback />}><InsightsPage /></Suspense>} />
                    <Route path="team" element={<Suspense fallback={<PageFallback />}><TeamPage /></Suspense>} />
                    <Route path="settings" element={<Suspense fallback={<PageFallback />}><SettingsPage /></Suspense>} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Route>
              </Routes>
            </Suspense>
            <UpdatePrompt />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
