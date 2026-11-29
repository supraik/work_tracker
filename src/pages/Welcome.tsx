import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useToast } from '../components/Toast';
import { BrandMark, Icon } from '../components/Icon';

/** First-time setup: collects the two things the app needs (name + rate). */
export const Welcome: React.FC = () => {
  const { settings, saveSettings, signOut } = useApp();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(settings?.full_name ?? '');
  const [employer, setEmployer] = useState(settings?.employer_name ?? '');
  const [rate, setRate] = useState(settings && settings.hourly_rate > 0 ? String(settings.hourly_rate) : '');
  const [saving, setSaving] = useState(false);

  const rateNum = Number(rate);
  const canSubmit = fullName.trim().length > 0 && rateNum > 0 && !saving;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      await saveSettings({
        full_name: fullName.trim(),
        employer_name: employer.trim(),
        hourly_rate: rateNum,
      });
      showToast(`You're all set, ${fullName.trim().split(' ')[0]}`, 'success');
      navigate('/', { replace: true });
    } catch {
      showToast("Couldn't save. Check your connection and try again.", 'error');
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-canvas text-ink px-6 pt-safe pb-safe">
      <div className="flex-1 w-full max-w-sm mx-auto py-12 flex flex-col justify-center">
        <div className="animate-fade-in">
          <BrandMark size={48} />
          <h1 className="font-display text-[44px] leading-[1.02] tracking-tight mt-8">
            Let&apos;s set
            <br />
            <span className="italic text-ink-2">you up.</span>
          </h1>
          <p className="text-[15px] text-ink-2 mt-4 leading-relaxed">
            Two details and you&apos;re ready to clock in. These appear on your monthly report.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-10 space-y-5 animate-slide-up" style={{ animationDelay: '80ms' }}>
          <div>
            <label htmlFor="w-name" className="label">
              Your name
            </label>
            <input
              id="w-name"
              type="text"
              autoComplete="name"
              autoFocus
              placeholder="Priya Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input"
            />
          </div>

          <div>
            <label htmlFor="w-rate" className="label">
              Hourly rate
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-3 num">₹</span>
              <input
                id="w-rate"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="500"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="input num pl-9"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-3 text-sm">per hour</span>
            </div>
          </div>

          <div>
            <label htmlFor="w-employer" className="label">
              Employer <span className="text-ink-3 font-normal">· optional</span>
            </label>
            <input
              id="w-employer"
              type="text"
              autoComplete="organization"
              placeholder="Company name"
              value={employer}
              onChange={(e) => setEmployer(e.target.value)}
              className="input"
            />
          </div>

          <button type="submit" disabled={!canSubmit} className="btn-primary btn-lg w-full !mt-8">
            {saving ? 'Saving' : 'Get started'}
            {!saving && <Icon name="arrowRight" size={18} />}
          </button>
        </form>
      </div>

      <p className="text-center text-xs text-ink-3 pb-6">
        You can change these any time in Settings ·{' '}
        <button type="button" onClick={() => void signOut()} className="underline underline-offset-2 hover:text-ink">
          Sign out
        </button>
      </p>
    </div>
  );
};
