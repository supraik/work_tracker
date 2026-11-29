import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { BrandMark, Icon } from '../components/Icon';

/**
 * Email + password sign-in.
 * No emails are sent, so there are no rate limits, templates or links to deal with,
 * and it works inside the installed home-screen app. Accounts are created by the
 * owner in the Supabase dashboard (public sign-ups stay disabled).
 */
export const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedEmail = email.trim().toLowerCase();
  const canSubmit = normalizedEmail.length > 0 && password.length > 0 && !busy;

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    if (!navigator.onLine) {
      setError("You're offline. Connect to the internet and try again.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      if (err || !data.session) {
        const msg = (err?.message ?? '').toLowerCase();
        if (msg.includes('invalid login credentials')) setError('Wrong email or password. Please try again.');
        else if (msg.includes('email not confirmed'))
          setError('This account isn\'t confirmed yet. Tick "Auto Confirm User" when creating it in Supabase.');
        else if (err?.status === 429 || msg.includes('rate')) setError('Too many attempts. Please wait a minute and try again.');
        else setError("Couldn't sign in. Please try again.");
        setBusy(false);
        return;
      }
      // Success: AppProvider picks up the session and swaps in the app.
      setDone(true);
    } catch {
      setError("Can't reach the server. Try again in a minute.");
      setBusy(false);
    }
  };

  const clearError = () => {
    if (error) setError(null);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-canvas text-ink px-6 pt-safe pb-safe">
      <div className="flex-1 flex flex-col justify-center w-full max-w-sm mx-auto py-10">
        <div className="mb-10 animate-fade-in">
          <BrandMark size={48} />
          <h1 className="font-display text-[44px] leading-[1.02] tracking-tight mt-8">
            {done ? (
              <>
                Welcome
                <br />
                <span className="italic text-ink-2">back.</span>
              </>
            ) : (
              <>
                Your hours,
                <br />
                <span className="italic text-ink-2">kept simply.</span>
              </>
            )}
          </h1>
          <p className="text-[15px] text-ink-2 mt-4 leading-relaxed">
            {done ? 'Opening your day…' : 'Sign in to track your shifts and earnings.'}
          </p>
        </div>

        {done ? (
          <div className="flex items-center gap-3 animate-fade-in" role="status">
            <span className="w-10 h-10 rounded-full bg-ink text-canvas flex items-center justify-center animate-pop">
              <Icon name="check" size={20} strokeWidth={2} />
            </span>
            <span className="text-[15px] text-ink-2">Signed in</span>
          </div>
        ) : (
          <form onSubmit={signIn} className="space-y-3 animate-slide-up" noValidate>
            <div>
              <label htmlFor="email" className="sr-only">
                Email
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoFocus
                placeholder="Email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError();
                }}
                aria-invalid={!!error}
                aria-describedby={error ? 'login-error' : undefined}
                className="input h-14"
              />
            </div>
            <div className="relative">
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearError();
                }}
                aria-invalid={!!error}
                aria-describedby={error ? 'login-error' : undefined}
                className="input h-14 pr-14"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="icon-btn absolute right-1.5 top-1/2 -translate-y-1/2"
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} />
              </button>
            </div>

            {error && (
              <p id="login-error" role="alert" className="text-sm text-danger px-1">
                {error}
              </p>
            )}

            <button type="submit" disabled={!canSubmit} className="btn-primary btn-lg w-full !mt-5">
              {busy && (
                <span
                  className="w-4 h-4 border-[1.5px] border-canvas/30 border-t-canvas rounded-full animate-spin"
                  aria-hidden="true"
                />
              )}
              {busy ? 'Signing in' : 'Sign in'}
              {!busy && <Icon name="arrowRight" size={18} />}
            </button>
          </form>
        )}
      </div>
      <p className="text-center text-xs text-ink-3 pb-6 px-4">
        Private workspace · Forgot your password? Ask the app owner to reset it.
      </p>
    </div>
  );
};
