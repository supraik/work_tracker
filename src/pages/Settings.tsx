import React, { useState } from 'react';
import type { Settings as SettingsType, RoundingMinutes } from '../lib/types';
import { useApp, useSettings } from '../context/AppContext';
import { useToast } from '../components/Toast';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { Switch } from '../components/Switch';
import { ChangePasswordSheet } from '../components/ChangePasswordSheet';
import pkg from '../../package.json';

import { exportAllDataCsv, getBackupFileName } from '../export/csv';
import { shareOrDownload } from '../export/share';

interface SettingsProps {
  onExportCsv?: () => void;
}

const ROUNDING: { value: RoundingMinutes; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 5, label: '5m' },
  { value: 10, label: '10m' },
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
];

/** Inline input row inside a grouped card: label on the left, value on the right. */
const Row: React.FC<{ htmlFor?: string; label: string; children: React.ReactNode; hint?: string }> = ({
  htmlFor,
  label,
  children,
  hint,
}) => (
  <div className="px-4 py-3">
    <div className="flex items-center justify-between gap-4 min-h-[44px]">
      <label htmlFor={htmlFor} className="text-[15px] text-ink shrink-0">
        {label}
      </label>
      {children}
    </div>
    {hint && <p className="text-xs text-ink-3 -mt-0.5 pb-0.5">{hint}</p>}
  </div>
);

const inlineInput =
  'flex-1 min-w-0 h-11 bg-transparent text-right text-[15px] text-ink placeholder:text-ink-3 focus:outline-none';

export const Settings: React.FC<SettingsProps> = ({ onExportCsv }) => {
  const saved = useSettings();
  const { saveSettings, signOut } = useApp();
  // Local draft, so typing doesn't change the rest of the app until saved
  const [settings, setSettings] = useState<SettingsType>(saved);
  const [saving, setSaving] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const isDirty = JSON.stringify(settings) !== JSON.stringify(saved);
  const [exporting, setExporting] = useState(false);
  const { showToast } = useToast();

  const handleExportBackup = async () => {
    if (onExportCsv) {
      onExportCsv();
      return;
    }
    setExporting(true);
    try {
      const blob = await exportAllDataCsv();
      await shareOrDownload(blob, getBackupFileName());
      showToast('Backup exported', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error exporting CSV backup', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings.full_name.trim()) {
      showToast('Please enter your full name.', 'error');
      return;
    }

    if (!(settings.hourly_rate > 0)) {
      showToast('Please enter an hourly rate above ₹0.', 'error');
      return;
    }

    setSaving(true);
    try {
      const updated = await saveSettings({
        full_name: settings.full_name.trim(),
        employer_name: settings.employer_name.trim(),
        hourly_rate: Number(settings.hourly_rate),
        currency: 'INR',
        rounding_minutes: settings.rounding_minutes,
        default_break_minutes: Number(settings.default_break_minutes) || 0,
        show_earnings_on_report: settings.show_earnings_on_report,
      });
      setSettings(updated);
      showToast('Settings saved', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setConfirmSignOut(false);
    try {
      await signOut();
    } catch {
      showToast("Couldn't sign out. Check your connection.", 'error');
    }
  };

  return (
    <div className="page">
      <h1 className="page-title">Settings</h1>

      <form onSubmit={handleSubmit} className="space-y-7">
        <section>
          <h2 className="section-title">Profile</h2>
          <div className="card divide-y divide-line">
            <Row htmlFor="s-name" label="Name">
              <input
                id="s-name"
                type="text"
                required
                autoComplete="name"
                placeholder="Your full name"
                value={settings.full_name}
                onChange={(e) => setSettings({ ...settings, full_name: e.target.value })}
                className={inlineInput}
              />
            </Row>
            <Row htmlFor="s-employer" label="Employer">
              <input
                id="s-employer"
                type="text"
                autoComplete="organization"
                placeholder="Optional"
                value={settings.employer_name}
                onChange={(e) => setSettings({ ...settings, employer_name: e.target.value })}
                className={inlineInput}
              />
            </Row>
          </div>
          <p className="hint px-1">Both are printed on your monthly report.</p>
        </section>

        <section>
          <h2 className="section-title">Pay</h2>
          <div className="card divide-y divide-line">
            <Row htmlFor="s-rate" label="Hourly rate">
              <div className="flex-1 flex items-center justify-end gap-1 min-w-0">
                <span className="text-ink-3 num">₹</span>
                <input
                  id="s-rate"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  required
                  placeholder="500"
                  value={settings.hourly_rate || ''}
                  onChange={(e) => setSettings({ ...settings, hourly_rate: parseFloat(e.target.value) || 0 })}
                  style={{ width: `${Math.max(3, String(settings.hourly_rate || '').length) + 1}ch` }}
                  className={`${inlineInput} num flex-none`}
                />
              </div>
            </Row>
            <Row htmlFor="s-break" label="Default break">
              <div className="flex-1 flex items-center justify-end gap-1.5 min-w-0">
                <input
                  id="s-break"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="720"
                  placeholder="0"
                  value={settings.default_break_minutes || 0}
                  onChange={(e) => setSettings({ ...settings, default_break_minutes: parseInt(e.target.value, 10) || 0 })}
                  className={`${inlineInput} num flex-none w-16`}
                />
                <span className="text-ink-3 text-[15px]">min</span>
              </div>
            </Row>
            <div className="px-4 py-3.5">
              <p className="text-[15px] text-ink" id="s-rounding">
                Round shifts to
              </p>
              <div className="flex flex-wrap gap-2 mt-3" role="radiogroup" aria-labelledby="s-rounding">
                {ROUNDING.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    role="radio"
                    aria-checked={settings.rounding_minutes === r.value}
                    onClick={() => setSettings({ ...settings, rounding_minutes: r.value })}
                    className={`chip ${settings.rounding_minutes === r.value ? 'chip-active' : ''}`}
                  >
                    <span className={r.value ? 'num' : ''}>{r.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="hint px-1">
            New rate applies to new entries only. Rounding applies to new and edited shifts. The default break is
            pre-selected when you clock out.
          </p>
        </section>

        <section>
          <h2 className="section-title">Report</h2>
          <div className="card px-4 py-3.5 flex items-center justify-between gap-4">
            <div>
              <p className="text-[15px] text-ink">Show earnings</p>
              <p className="text-xs text-ink-3 mt-0.5">Include rate and amount by default</p>
            </div>
            <Switch
              checked={settings.show_earnings_on_report}
              onChange={(v) => setSettings({ ...settings, show_earnings_on_report: v })}
              label="Show earnings on report by default"
            />
          </div>
        </section>

        {/* Save bar only appears when there is something to save */}
        {(isDirty || saving) && (
          <button
            type="submit"
            disabled={saving}
            className="btn-primary btn-lg w-full sticky z-10 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] shadow-dock animate-slide-up"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        )}
      </form>

      <section>
        <h2 className="section-title">Data</h2>
        <div className="card overflow-hidden">
          <button
            type="button"
            onClick={handleExportBackup}
            disabled={exporting}
            className="w-full flex items-center gap-3 px-4 min-h-[56px] text-left hover:bg-sunken/60 active:bg-sunken transition-colors disabled:opacity-50"
          >
            <Icon name="download" size={20} className="text-ink-2" />
            <span className="flex-1">
              <span className="block text-[15px] text-ink">{exporting ? 'Preparing backup…' : 'Export all data'}</span>
              <span className="block text-xs text-ink-3">CSV backup of every entry</span>
            </span>
            <Icon name="chevronRight" size={16} className="text-ink-3/60" />
          </button>
        </div>
      </section>

      <section>
        <h2 className="section-title">Account</h2>
        <div className="card overflow-hidden divide-y divide-line">
          <button
            type="button"
            onClick={() => setShowChangePassword(true)}
            className="w-full flex items-center gap-3 px-4 min-h-[56px] text-left text-ink hover:bg-sunken/60 active:bg-sunken transition-colors"
          >
            <Icon name="lock" size={20} className="text-ink-2" />
            <span className="text-[15px] flex-1">Change password</span>
            <Icon name="chevronRight" size={16} className="text-ink-3" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmSignOut(true)}
            className="w-full flex items-center gap-3 px-4 min-h-[56px] text-left text-danger hover:bg-danger-soft/50 active:bg-danger-soft transition-colors"
          >
            <Icon name="signout" size={20} />
            <span className="text-[15px]">Sign out</span>
          </button>
        </div>
      </section>

      <p className="text-center text-xs text-ink-3 pt-2">
        Hours <span className="num">v{pkg.version}</span> · Times in IST
      </p>

      <ConfirmDialog
        isOpen={confirmSignOut}
        title="Sign out?"
        message="You'll need your email and password to sign back in."
        confirmLabel="Sign out"
        isDestructive
        onConfirm={() => void handleSignOut()}
        onCancel={() => setConfirmSignOut(false)}
      />

      <ChangePasswordSheet isOpen={showChangePassword} onClose={() => setShowChangePassword(false)} />
    </div>
  );
};
