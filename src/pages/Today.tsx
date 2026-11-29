import React, { useState, useEffect, useCallback } from 'react';
import type { Entry, Settings } from '../lib/types';
import { getOpenShift, clockIn, clockOut, getTodayEntries, getMonthMiniSummary } from '../api/entries';
import { getSettings } from '../api/settings';
import { todayIST, timeIST, formatIST } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { EntryListItem } from '../components/EntryListItem';
import { EntryForm } from '../components/EntryForm';
import { EventForm } from '../components/EventForm';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';

export const Today: React.FC = () => {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [openShift, setOpenShift] = useState<Entry | null>(null);
  const [todayEntries, setTodayEntries] = useState<Entry[]>([]);
  const [monthSummary, setMonthSummary] = useState({ totalHours: 0, totalAmount: 0 });
  const [loading, setLoading] = useState(true);

  // Modals & Sheets
  const [showManualForm, setShowManualForm] = useState(false);
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [showClockOutSheet, setShowClockOutSheet] = useState(false);
  const [selectedBreak, setSelectedBreak] = useState(0);
  const [customBreak, setCustomBreak] = useState('');
  const [clockingIn, setClockingIn] = useState(false);
  const [clockingOut, setClockingOut] = useState(false);

  // Live timer state
  const [elapsedText, setElapsedText] = useState('0h 00m');
  const { showToast } = useToast();

  const loadData = useCallback(async () => {
    try {
      const [s, oShift, tEntries, mSummary] = await Promise.all([
        getSettings(),
        getOpenShift(),
        getTodayEntries(),
        getMonthMiniSummary(),
      ]);
      setSettings(s);
      setOpenShift(oShift);
      setTodayEntries(tEntries);
      setMonthSummary(mSummary);
      if (s) {
        setSelectedBreak(s.default_break_minutes || 0);
      }
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Running timer for open shift
  useEffect(() => {
    if (!openShift || !openShift.in_time) return;

    const updateTimer = () => {
      try {
        const inParts = openShift.in_time!.split(':');
        const inHours = parseInt(inParts[0], 10);
        const inMins = parseInt(inParts[1], 10);

        const now = timeIST();
        const nowParts = now.split(':');
        const nowHours = parseInt(nowParts[0], 10);
        const nowMins = parseInt(nowParts[1], 10);

        let diffMins = nowHours * 60 + nowMins - (inHours * 60 + inMins);
        // If open shift started on a previous day or crossed midnight
        const isPrevDay = openShift.work_date < todayIST();
        if (isPrevDay) {
          diffMins += 1440;
        } else if (diffMins < 0) {
          diffMins += 1440;
        }

        const h = Math.floor(Math.max(0, diffMins) / 60);
        const m = Math.max(0, diffMins) % 60;
        setElapsedText(`${h}h ${m < 10 ? '0' : ''}${m}m`);
      } catch {
        setElapsedText('0h 00m');
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 10000); // refresh every 10s
    return () => clearInterval(interval);
  }, [openShift]);

  const handleClockIn = async () => {
    if (clockingIn) return;
    setClockingIn(true);
    try {
      const entry = await clockIn();
      setOpenShift(entry);
      showToast(`Clocked in at ${timeIST()}`, 'success');
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not clock in', 'error');
    } finally {
      setClockingIn(false);
    }
  };

  const handleConfirmClockOut = async () => {
    if (!openShift || clockingOut) return;
    setClockingOut(true);
    try {
      const breakMins = customBreak !== '' ? parseInt(customBreak, 10) || 0 : selectedBreak;
      const completed = await clockOut(openShift.id, breakMins);
      showToast(`Clocked out — ${completed.hours} hrs`, 'success');
      setShowClockOutSheet(false);
      setOpenShift(null);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not clock out', 'error');
    } finally {
      setClockingOut(false);
    }
  };

  if (loading) {
    return <LoadingSpinner message="Loading your day..." />;
  }

  const todayDateStr = todayIST();
  const formattedTodayHeader = formatIST(todayDateStr, 'EEEE, dd MMM');
  const isForgotToClockOut = openShift && openShift.work_date < todayDateStr;

  return (
    <div className="max-w-xl mx-auto px-4 py-5 space-y-5 pb-24">
      {/* Date Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
            Today
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {formattedTodayHeader}
          </h1>
        </div>
      </div>

      {/* Forgot to Clock Out Warning Banner */}
      {isForgotToClockOut && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-2xl flex items-start gap-3">
          <div className="text-amber-600 text-xl font-bold">⚠️</div>
          <div className="flex-1 text-sm">
            <p className="font-semibold text-amber-900 dark:text-amber-200">
              You didn&apos;t clock out on {formatIST(openShift.work_date, 'EEE dd MMM')}.
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
              Please set the out-time to close that shift before logging new entries.
            </p>
            <button
              onClick={() => setEditingEntry(openShift)}
              className="mt-2 text-xs font-bold text-amber-800 dark:text-amber-300 underline"
            >
              Set out-time now &rarr;
            </button>
          </div>
        </div>
      )}

      {/* Main Clock Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm text-center">
        {openShift ? (
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              Shift in progress
            </div>

            <div>
              <p className="text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {elapsedText}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Clocked in at <span className="font-semibold">{openShift.in_time?.slice(0, 5)}</span>
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowClockOutSheet(true)}
                disabled={clockingOut}
                className="w-full py-4 px-6 bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white font-bold rounded-2xl shadow-lg shadow-rose-600/20 text-lg transition-all"
              >
                Clock Out
              </button>
              <button
                type="button"
                onClick={() => setEditingEntry(openShift)}
                className="mt-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline"
              >
                Edit in-time
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ready to begin work? Tap below to start your shift.
            </p>

            <button
              type="button"
              onClick={handleClockIn}
              disabled={clockingIn}
              className="w-full py-5 px-6 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold rounded-2xl shadow-lg shadow-emerald-600/20 text-xl transition-all"
            >
              {clockingIn ? 'Clocking In...' : 'Clock In'}
            </button>

            {/* Secondary Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowManualForm(true)}
                className="py-3 px-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
              >
                <span>+</span> Add manually
              </button>

              <button
                type="button"
                onClick={() => setShowEventForm(true)}
                className="py-3 px-3 rounded-xl border border-purple-200 dark:border-purple-900/60 hover:bg-purple-50 dark:hover:bg-purple-950/30 text-purple-700 dark:text-purple-300 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
              >
                <span>+</span> Add event
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mini Month Summary Card */}
      <div className="bg-slate-100 dark:bg-slate-900/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            {formatIST(todayDateStr, 'MMMM yyyy')} So Far
          </p>
          <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
            {formatHoursDecimal(monthSummary.totalHours)} hrs worked
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Earnings
          </p>
          <p className="text-base font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {formatCurrency(monthSummary.totalAmount)}
          </p>
        </div>
      </div>

      {/* Today's Entries Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
            Today&apos;s Logs ({todayEntries.length})
          </h2>
          {openShift && (
            <button
              onClick={() => setShowManualForm(true)}
              className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
            >
              + Manual entry
            </button>
          )}
        </div>

        {todayEntries.length === 0 ? (
          <div className="p-6 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 text-slate-400 text-sm">
            No shifts logged yet today.
          </div>
        ) : (
          <div className="space-y-2">
            {todayEntries.map((entry) => (
              <EntryListItem
                key={entry.id}
                entry={entry}
                onSelect={(selected) => setEditingEntry(selected)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Clock Out Break Sheet */}
      {showClockOutSheet && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Break taken?</h3>
              <button
                onClick={() => setShowClockOutSheet(false)}
                className="text-slate-400 hover:text-slate-600 text-lg"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select break duration to deduct from this shift:
            </p>

            <div className="grid grid-cols-3 gap-2">
              {[0, 15, 30, 45, 60].map((mins) => (
                <button
                  type="button"
                  key={mins}
                  onClick={() => {
                    setSelectedBreak(mins);
                    setCustomBreak('');
                  }}
                  className={`py-2.5 px-2 rounded-xl text-xs font-semibold border transition-all ${
                    selectedBreak === mins && customBreak === ''
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {mins === 0 ? 'No Break' : `${mins} mins`}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Or custom minutes:
              </label>
              <input
                type="number"
                min="0"
                max="720"
                placeholder="e.g. 20"
                value={customBreak}
                onChange={(e) => setCustomBreak(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setShowClockOutSheet(false)}
                className="flex-1 py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClockOut}
                disabled={clockingOut}
                className="flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-md"
              >
                {clockingOut ? 'Saving...' : 'Confirm Clock Out'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Entry Form */}
      {settings && (
        <EntryForm
          isOpen={showManualForm}
          settings={settings}
          onClose={() => setShowManualForm(false)}
          onSaved={loadData}
        />
      )}

      {/* Edit Entry Form */}
      {settings && editingEntry && (
        <EntryForm
          isOpen={!!editingEntry}
          initialEntry={editingEntry}
          settings={settings}
          onClose={() => setEditingEntry(null)}
          onSaved={loadData}
        />
      )}

      {/* Event Form */}
      {settings && (
        <EventForm
          isOpen={showEventForm}
          settings={settings}
          onClose={() => setShowEventForm(false)}
          onSaved={loadData}
        />
      )}
    </div>
  );
};
