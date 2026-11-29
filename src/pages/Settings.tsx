import React, { useState, useEffect } from 'react';
import type { Settings as SettingsType, RoundingMinutes } from '../lib/types';
import { getSettings, updateSettings } from '../api/settings';
import { supabase } from '../lib/supabase';
import { useToast } from '../components/Toast';
import { LoadingSpinner } from '../components/LoadingSpinner';

import { exportAllDataCsv, getBackupFileName } from '../export/csv';
import { shareOrDownload } from '../export/share';

interface SettingsProps {
  onSignOut?: () => void;
  onExportCsv?: () => void;
}

export const Settings: React.FC<SettingsProps> = ({ onSignOut, onExportCsv }) => {
  const [settings, setSettings] = useState<SettingsType | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
      showToast('CSV backup downloaded successfully!', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error exporting CSV backup', 'error');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    async function load() {
      try {
        const data = await getSettings();
        setSettings(data);
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Error loading settings', 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [showToast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;

    if (!settings.full_name.trim()) {
      showToast('Please enter your full name.', 'error');
      return;
    }

    if (settings.hourly_rate < 0) {
      showToast('Hourly rate cannot be negative.', 'error');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateSettings({
        full_name: settings.full_name.trim(),
        employer_name: settings.employer_name.trim(),
        hourly_rate: Number(settings.hourly_rate),
        currency: 'INR',
        rounding_minutes: settings.rounding_minutes,
        default_break_minutes: Number(settings.default_break_minutes) || 0,
        show_earnings_on_report: settings.show_earnings_on_report,
      });
      setSettings(updated);
      showToast('Settings saved successfully!', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    if (onSignOut) {
      onSignOut();
    }
  };

  if (loading) {
    return <LoadingSpinner message="Loading settings..." />;
  }

  if (!settings) {
    return (
      <div className="p-6 text-center text-slate-500">
        Unable to load settings. Please refresh or check connection.
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-6 pb-28">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your profile, hourly rates, and timesheet defaults
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Profile Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-800 dark:text-slate-200">Personal Information</h2>
          
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
              Your Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Priya Sharma"
              value={settings.full_name}
              onChange={(e) => setSettings({ ...settings, full_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
            />
            <p className="text-xs text-slate-400 mt-1">Printed on monthly reports sent to your employer.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
              Employer / Company Name (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Apex Creative Media"
              value={settings.employer_name}
              onChange={(e) => setSettings({ ...settings, employer_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
            />
          </div>
        </div>

        {/* Rates & Calculations Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-800 dark:text-slate-200">Pay & Calculation Rules</h2>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
              Default Hourly Rate (₹) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold">₹</span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="500"
                value={settings.hourly_rate || ''}
                onChange={(e) => setSettings({ ...settings, hourly_rate: parseFloat(e.target.value) || 0 })}
                className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium"
              />
            </div>
            <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
              Note: New rate applies to new entries only. Past entries keep their logged rate.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
              Shift Time Rounding
            </label>
            <select
              value={settings.rounding_minutes}
              onChange={(e) => setSettings({ ...settings, rounding_minutes: parseInt(e.target.value, 10) as RoundingMinutes })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
            >
              <option value={0}>Off (Exact minutes)</option>
              <option value={5}>Nearest 5 minutes</option>
              <option value={10}>Nearest 10 minutes</option>
              <option value={15}>Nearest 15 minutes (Quarter hour)</option>
              <option value={30}>Nearest 30 minutes (Half hour)</option>
            </select>
            <p className="text-xs text-slate-400 mt-1">Applies to new and edited shifts.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
              Default Break Duration (Minutes)
            </label>
            <input
              type="number"
              min="0"
              max="720"
              placeholder="0"
              value={settings.default_break_minutes || 0}
              onChange={(e) => setSettings({ ...settings, default_break_minutes: parseInt(e.target.value, 10) || 0 })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
            />
            <p className="text-xs text-slate-400 mt-1">Pre-selected when you tap Clock Out.</p>
          </div>
        </div>

        {/* Report Preferences Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-800 dark:text-slate-200">Report Preferences</h2>

          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Show Earnings on Monthly Report</p>
              <p className="text-xs text-slate-400">Include hourly rate and amount columns in PDF and Excel exports.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.show_earnings_on_report}
              onChange={(e) => setSettings({ ...settings, show_earnings_on_report: e.target.checked })}
              className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-xl shadow-md transition-colors text-base"
        >
          {saving ? 'Saving Settings...' : 'Save Settings'}
        </button>
      </form>

      {/* Backup & Session Actions */}
      <div className="mt-8 space-y-3">
        <button
          type="button"
          onClick={handleExportBackup}
          disabled={exporting}
          className="w-full py-3 px-4 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-700 dark:text-slate-200 font-medium rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          {exporting ? 'Generating CSV...' : 'Export All Data (CSV Backup)'}
        </button>

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full py-3 px-4 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-600 dark:text-rose-400 font-medium rounded-xl transition-colors text-sm"
        >
          Sign Out
        </button>

        <p className="text-center text-xs text-slate-400 pt-2">
          Work Tracker v1.0.0 · Asia/Kolkata (IST)
        </p>
      </div>
    </div>
  );
};
