import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { getSettings, updateSettings } from '../api/settings';
import type { Settings } from '../lib/types';
import { isProfileComplete } from '../lib/profile';

export type AppStatus = 'booting' | 'signedOut' | 'loadingProfile' | 'ready' | 'error';

interface AppContextValue {
  status: AppStatus;
  session: Session | null;
  settings: Settings | null;
  /** True when name or hourly rate is still missing (first-time setup). */
  needsSetup: boolean;
  saveSettings: (updates: Partial<Settings>) => Promise<Settings>;
  reloadSettings: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<AppStatus>('booting');
  const [session, setSession] = useState<Session | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  // Tracks which user we've loaded settings for, so token refreshes and
  // tab-focus SIGNED_IN events don't trigger reloads or redirects.
  const loadedForUser = useRef<string | null>(null);
  const statusRef = useRef<AppStatus>('booting');
  statusRef.current = status;

  const loadProfile = useCallback(async (userId: string) => {
    loadedForUser.current = userId;
    setStatus('loadingProfile');
    try {
      const s = await getSettings();
      if (loadedForUser.current !== userId) return; // user changed meanwhile
      // null means the stored session couldn't be used (e.g. expired while offline).
      // Treat it as a load failure, never as 'empty profile' (that would wrongly
      // send an existing user to first-time setup).
      if (!s) {
        setStatus('error');
        return;
      }
      setSettings(s);
      setStatus('ready');
    } catch {
      if (loadedForUser.current !== userId) return;
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    // onAuthStateChange emits INITIAL_SESSION immediately, so no separate
    // getSession() call is needed (that caused a double settings load).
    const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      const userId = newSession?.user.id ?? null;

      if (!userId) {
        loadedForUser.current = null;
        setSettings(null);
        setStatus('signedOut');
        return;
      }

      // Also retry when a token refresh finally succeeds while we're on the error screen
      // (e.g. the token expired offline and auth-js was in its refresh-failure cooldown).
      const recovered = statusRef.current === 'error' && (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN');
      if (event === 'INITIAL_SESSION' || loadedForUser.current !== userId || recovered) {
        // Defer: Supabase recommends not calling other supabase methods
        // synchronously inside this callback (it can deadlock the auth lock).
        setTimeout(() => void loadProfile(userId), 0);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [loadProfile]);

  const saveSettings = useCallback(async (updates: Partial<Settings>) => {
    const updated = await updateSettings(updates);
    setSettings(updated);
    return updated;
  }, []);

  const reloadSettings = useCallback(async () => {
    const id = session?.user.id;
    if (id) await loadProfile(id);
  }, [session, loadProfile]);

  const signOut = useCallback(async () => {
    // A global sign-out needs the server; if that fails (offline, server down)
    // fall back to clearing this device's session so Sign out always works.
    const { error } = await supabase.auth.signOut();
    if (error) await supabase.auth.signOut({ scope: 'local' });
  }, []);

  // On the 'can't reach the server' screen, retry automatically when back online.
  useEffect(() => {
    if (status !== 'error') return;
    const retry = () => void reloadSettings();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [status, reloadSettings]);

  return (
    <AppContext.Provider
      value={{
        status,
        session,
        settings,
        needsSetup: status === 'ready' && !isProfileComplete(settings),
        saveSettings,
        reloadSettings,
        signOut,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

/** Settings for the signed-in user. Only use inside the authenticated app. */
export function useSettings(): Settings {
  const { settings } = useApp();
  if (!settings) throw new Error('Settings not loaded');
  return settings;
}
