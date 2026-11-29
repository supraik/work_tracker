import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { BrandMark, Icon } from '../components/Icon';

const RESEND_SECONDS = 30;
const CODE_LENGTH = 6;

type Step = 'email' | 'code' | 'success';

export const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<Step>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const lastTried = useRef('');

  const normalizedEmail = email.trim().toLowerCase();

  // A sign-in or invite link that was expired or already used lands here with the
  // reason in the URL (#error=...). Explain it and clean the URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1));
    const code = params.get('error_code') || params.get('error');
    if (!code) return;
    setError(
      code === 'otp_expired'
        ? 'That sign-in link has expired or was already used. Enter your email to get a new one.'
        : "That sign-in link didn't work. Enter your email to get a new one.",
    );
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  // Resend countdown
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const sendCode = async () => {
    if (!normalizedEmail || busy) return;
    if (!navigator.onLine) {
      setError("You're offline. Connect to the internet and try again.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: {
          shouldCreateUser: false, // private app: no public sign-ups
          // The email may contain a sign-in link instead of a code: bring it back to this app.
          emailRedirectTo: window.location.origin + '/',
        },
      });
      if (err) {
        const msg = err.message.toLowerCase();
        if (msg.includes('signup') || msg.includes('not found') || msg.includes('not allowed')) {
          setError("This email doesn't have access. This app is private.");
        } else if (msg.includes('email rate limit')) {
          // Supabase's built-in email service only sends a few emails per hour.
          setError('Email limit reached for now. Supabase\'s free email service only sends a few emails an hour. Please try again later.');
        } else if (/after (\d+) seconds?/.test(msg)) {
          const secs = msg.match(/after (\d+) seconds?/)?.[1];
          setError(`For security, please wait ${secs} seconds before requesting another email.`);
        } else if (err.status === 429 || msg.includes('rate')) {
          setError('Too many attempts. Please wait a minute and try again.');
        } else {
          setError("Couldn't send the code. Check the email address and try again.");
        }
        return;
      }
      setCode('');
      lastTried.current = '';
      setStep('code');
      setResendIn(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch {
      setError("Can't reach the server. Try again in a minute.");
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (token: string) => {
    if (token.length !== CODE_LENGTH || busy) return;
    lastTried.current = token;
    setBusy(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.auth.verifyOtp({
        email: normalizedEmail,
        token,
        type: 'email',
      });
      if (err || !data.session) {
        setError("That code didn't work. Check it or request a new one.");
        setBusy(false);
        setTimeout(() => codeRef.current?.select(), 50);
        return;
      }
      // Success: the AppProvider picks up the new session and swaps in the
      // app. Keep a calm "signing in" state on screen until it does.
      setStep('success');
    } catch {
      setError("Can't reach the server. Try again in a minute.");
      setBusy(false);
    }
  };

  // Auto-verify as soon as all 6 digits are entered (typed, pasted or autofilled)
  useEffect(() => {
    if (step === 'code' && code.length === CODE_LENGTH && code !== lastTried.current) {
      void verifyCode(code);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step]);

  const spinner = <span className="w-4 h-4 border-[1.5px] border-canvas/30 border-t-canvas rounded-full animate-spin" aria-hidden="true" />;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-canvas text-ink px-6 pt-safe pb-safe">
      <div className="flex-1 flex flex-col justify-center w-full max-w-sm mx-auto py-10">
        <div className="mb-10 animate-fade-in">
          <BrandMark size={48} />
          <h1 className="font-display text-[44px] leading-[1.02] tracking-tight mt-8">
            {step === 'email' && <>Your hours,<br /><span className="italic text-ink-2">kept simply.</span></>}
            {step === 'code' && <>Check your<br /><span className="italic text-ink-2">inbox.</span></>}
            {step === 'success' && <>Welcome<br /><span className="italic text-ink-2">back.</span></>}
          </h1>
          <p className="text-[15px] text-ink-2 mt-4 leading-relaxed">
            {step === 'email' && "Sign in with your email. We'll email you a sign-in link or code, no password needed."}
            {step === 'code' && (
              <>
                We emailed <span className="text-ink font-medium break-all">{normalizedEmail}</span>. Tap the sign-in
                link in it, or enter the 6-digit code if it has one.
              </>
            )}
            {step === 'success' && 'Opening your day…'}
          </p>
        </div>

        {step === 'email' && (
          <form
            key="email"
            onSubmit={(e) => {
              e.preventDefault();
              void sendCode();
            }}
            className="space-y-3 animate-slide-up"
          >
            <label htmlFor="email" className="sr-only">
              Email
            </label>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              aria-invalid={!!error}
              aria-describedby={error ? 'login-error' : undefined}
              className="input h-14"
            />
            {error && <ErrorText>{error}</ErrorText>}
            <button type="submit" disabled={busy || !normalizedEmail} className="btn-primary btn-lg w-full">
              {busy ? spinner : null}
              {busy ? 'Sending code' : 'Continue'}
              {!busy && <Icon name="arrowRight" size={18} />}
            </button>
          </form>
        )}

        {step === 'code' && (
          <form
            key="code"
            onSubmit={(e) => {
              e.preventDefault();
              lastTried.current = '';
              void verifyCode(code);
            }}
            className="space-y-3 animate-slide-up"
          >
            <label htmlFor="otp" className="sr-only">
              6-digit code
            </label>
            <div className="relative">
              <input
                ref={codeRef}
                id="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={CODE_LENGTH}
                autoFocus
                value={code}
                disabled={busy}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH));
                  setError(null);
                }}
                aria-invalid={!!error}
                aria-describedby={error ? 'login-error' : undefined}
                className="absolute inset-0 w-full h-full opacity-0 z-10 caret-transparent outline-none focus-visible:outline-none"
              />
              {/* Visual code boxes; the real input sits invisibly on top */}
              <div className="grid grid-cols-6 gap-2" aria-hidden="true">
                {Array.from({ length: CODE_LENGTH }).map((_, i) => {
                  const filled = i < code.length;
                  const active = i === code.length && !busy;
                  return (
                    <div
                      key={i}
                      className={`h-16 rounded-2xl flex items-center justify-center num text-2xl transition-all duration-150 ${
                        error ? 'bg-danger-soft text-danger' : filled ? 'bg-surface border border-line' : 'bg-sunken'
                      } ${active ? 'ring-[1.5px] ring-ink bg-surface' : ''}`}
                    >
                      {code[i] ?? ''}
                    </div>
                  );
                })}
              </div>
            </div>
            {error && <ErrorText>{error}</ErrorText>}
            <button type="submit" disabled={busy || code.length < CODE_LENGTH} className="btn-primary btn-lg w-full">
              {busy && spinner}
              {busy ? 'Verifying' : 'Verify'}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setError(null);
                }}
                className="btn-ghost -ml-3"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={resendIn > 0 || busy}
                onClick={() => void sendCode()}
                className="btn-ghost -mr-3 text-ink tabular-nums disabled:opacity-100 disabled:text-ink-3"
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        {step === 'success' && (
          <div className="flex items-center gap-3 animate-fade-in" role="status">
            <span className="w-10 h-10 rounded-full bg-ink text-canvas flex items-center justify-center animate-pop">
              <Icon name="check" size={20} strokeWidth={2} />
            </span>
            <span className="text-[15px] text-ink-2">Signed in</span>
          </div>
        )}
      </div>
      <p className="text-center text-xs text-ink-3 pb-6">Private workspace · access by invitation</p>
    </div>
  );
};

const ErrorText: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p id="login-error" role="alert" className="text-sm text-danger px-1">
    {children}
  </p>
);
