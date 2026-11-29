import React, { useEffect, useState, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { getSettings } from './api/settings';
import { ToastProvider, useToast } from './components/Toast';
import { LoadingSpinner } from './components/LoadingSpinner';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Today } from './pages/Today';
import { History } from './pages/History';
import { Events } from './pages/Events';
import { Settings } from './pages/Settings';

// Lazy-load heavy report and analytics pages for high speed mobile performance
const Report = lazy(() => import('./pages/Report').then((m) => ({ default: m.Report })));
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));

const AppContent: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsProfileSetup, setNeedsProfileSetup] = useState(false);
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    // 1. Initial session check
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        checkSettings(session.user.id);
      } else {
        setLoading(false);
      }
    });

    // 2. Auth state subscription
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        checkSettings(session.user.id);
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const checkSettings = async (_userId: string) => {
    try {
      const settings = await getSettings();
      if (!settings || !settings.full_name.trim() || Number(settings.hourly_rate) <= 0) {
        setNeedsProfileSetup(true);
        navigate('/settings');
        showToast("Let's set up your name and hourly rate first.", 'info');
      } else {
        setNeedsProfileSetup(false);
      }
    } catch {
      // Continue if offline or initial load
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading Work Tracker..." />;
  }

  if (!session) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLoginSuccess={() => setLoading(true)} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route
          index
          element={needsProfileSetup ? <Navigate to="/settings" replace /> : <Today />}
        />
        <Route path="history" element={<History />} />
        <Route path="events" element={<Events />} />
        <Route
          path="report"
          element={
            <Suspense fallback={<LoadingSpinner message="Loading report..." />}>
              <Report />
            </Suspense>
          }
        />
        <Route
          path="dashboard"
          element={
            <Suspense fallback={<LoadingSpinner message="Loading analytics..." />}>
              <Dashboard />
            </Suspense>
          }
        />
        <Route path="settings" element={<Settings onSignOut={() => setSession(null)} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </ToastProvider>
  );
};

export default App;
