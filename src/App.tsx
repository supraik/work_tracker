import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { LoadingSpinner } from './components/LoadingSpinner';
import { Splash } from './components/Splash';
import { Layout } from './components/Layout';
import { AppProvider, useApp } from './context/AppContext';
import { isSupabaseConfigured } from './lib/supabase';
import { Login } from './pages/Login';
import { Welcome } from './pages/Welcome';
import { Today } from './pages/Today';
import { History } from './pages/History';
import { Events } from './pages/Events';
import { Settings } from './pages/Settings';

// Lazy-load heavy report and analytics pages (jsPDF, exceljs, Recharts)
const Report = lazy(() => import('./pages/Report').then((m) => ({ default: m.Report })));
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));

// Warm the lazy chunks once the app is idle so tab switches feel instant.
function prefetchLazyPages() {
  const run = () => {
    import('./pages/Report').catch(() => {}); // offline: the chunk loads on demand later
    import('./pages/Dashboard').catch(() => {});
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run);
  else setTimeout(run, 1500);
}

const AppRoutes: React.FC = () => {
  const { status, needsSetup, reloadSettings, signOut } = useApp();

  React.useEffect(() => {
    if (status === 'ready') prefetchLazyPages();
  }, [status]);

  if (status === 'booting') return <Splash />;

  if (status === 'loadingProfile') return <Splash />;

  if (status === 'error') {
    return (
      <Splash
        message="Can't reach the server. Check your connection and try again."
        action={
          <div className="flex gap-3">
            <button
              onClick={() => void reloadSettings()}
              className="btn-primary"
            >
              Try again
            </button>
            <button
              onClick={() => void signOut()}
              className="btn-secondary"
            >
              Sign out
            </button>
          </div>
        }
      />
    );
  }

  if (status === 'signedOut') {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (needsSetup) {
    return (
      <Routes>
        <Route path="/welcome" element={<Welcome />} />
        <Route path="*" element={<Navigate to="/welcome" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Today />} />
        <Route path="history" element={<History />} />
        <Route path="events" element={<Events />} />
        <Route
          path="report"
          element={
            <Suspense fallback={<LoadingSpinner />}>
              <Report />
            </Suspense>
          }
        />
        <Route
          path="dashboard"
          element={
            <Suspense fallback={<LoadingSpinner />}>
              <Dashboard />
            </Suspense>
          }
        />
        <Route path="settings" element={<Settings />} />
        {/* /login and /welcome land here after sign-in/setup → go home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

/** Shown when the build has no Supabase settings, instead of a frozen splash screen. */
const NotConfigured: React.FC = () => (
  <Splash
    message="This app isn't connected to its database yet. If you deployed it, add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the hosting environment variables and redeploy."
  />
);

export const App: React.FC = () =>
  !isSupabaseConfigured ? (
    <NotConfigured />
  ) : (
  <ToastProvider>
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  </ToastProvider>
);

export default App;
