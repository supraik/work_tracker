import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import type { Entry, Settings, ReportItem } from '../lib/types';
import { getMonthEntries } from '../api/entries';
import { getSettings } from '../api/settings';
import { getReportForMonth } from '../api/reports';
import { todayIST, formatIST } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { MonthPicker } from '../components/MonthPicker';
import { EntryListItem } from '../components/EntryListItem';
import { EntryForm } from '../components/EntryForm';
import { EventForm } from '../components/EventForm';
import { LoadingSpinner } from '../components/LoadingSpinner';

export const History: React.FC = () => {
  const [currentMonth, setCurrentMonth] = useState(todayIST().slice(0, 7));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [sentReport, setSentReport] = useState<ReportItem | null>(null);
  const [loading, setLoading] = useState(true);

  // Modals
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [showAddShift, setShowAddShift] = useState(false);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [showFabMenu, setShowFabMenu] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [s, data, rep] = await Promise.all([
        getSettings(),
        getMonthEntries(currentMonth),
        getReportForMonth(currentMonth),
      ]);
      setSettings(s);
      setEntries(data);
      setSentReport(rep);
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [currentMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Group entries by work_date
  const groupedEntries = entries.reduce<Record<string, Entry[]>>((acc, entry) => {
    const d = entry.work_date;
    if (!acc[d]) acc[d] = [];
    acc[d].push(entry);
    return acc;
  }, {});

  const datesSorted = Object.keys(groupedEntries).sort((a, b) => b.localeCompare(a));

  // Compute month totals
  const totalHours = entries.reduce((acc, curr) => acc + (Number(curr.hours) || 0), 0);
  const totalAmount = entries.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  return (
    <div className="max-w-xl mx-auto px-4 py-5 space-y-4 pb-28">
      {/* Top Header & Events Link */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">History</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Review past shifts and events</p>
        </div>
        <Link
          to="/events"
          className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-purple-300 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 transition-colors flex items-center gap-1"
        >
          <span>✨</span> Manage Events
        </Link>
      </div>

      {/* Month Picker */}
      <MonthPicker currentMonth={currentMonth} onChange={(m) => setCurrentMonth(m)} />

      {/* Sent Month Warning Banner */}
      {sentReport && (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
          <span>ℹ️</span>
          <span>
            You already sent this month&apos;s report on {formatIST(sentReport.sent_at, 'dd MMM yyyy')}.
          </span>
        </div>
      )}

      {/* Entries List */}
      {loading ? (
        <LoadingSpinner message="Loading entries..." />
      ) : datesSorted.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 text-slate-400 text-sm">
          No entries found for this month.
        </div>
      ) : (
        <div className="space-y-4">
          {datesSorted.map((dateStr) => {
            const dayEntries = groupedEntries[dateStr];
            const dayHours = dayEntries.reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
            return (
              <div key={dateStr} className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                    {formatIST(dateStr, 'EEE, dd MMM yyyy')}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {formatHoursDecimal(dayHours)} hrs
                  </span>
                </div>
                <div className="space-y-1.5">
                  {dayEntries.map((entry) => (
                    <EntryListItem
                      key={entry.id}
                      entry={entry}
                      onSelect={(selected) => setEditingEntry(selected)}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {/* Month Total Card */}
          <div className="bg-slate-100 dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 flex items-center justify-between mt-6">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Month Total ({entries.length} {entries.length === 1 ? 'entry' : 'entries'})
              </p>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {formatHoursDecimal(totalHours)} hrs
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Earnings</p>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatCurrency(totalAmount)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Floating Action Button */}
      <div className="fixed bottom-20 right-4 sm:right-auto sm:left-1/2 sm:translate-x-56 z-30">
        {showFabMenu && (
          <div className="mb-2 flex flex-col gap-2 items-end animate-in fade-in slide-in-from-bottom-2 duration-150">
            <button
              onClick={() => {
                setShowFabMenu(false);
                setShowAddEvent(true);
              }}
              className="px-4 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold shadow-lg flex items-center gap-1.5 hover:bg-purple-700"
            >
              <span>✨</span> + Add Event
            </button>
            <button
              onClick={() => {
                setShowFabMenu(false);
                setShowAddShift(true);
              }}
              className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-lg flex items-center gap-1.5 hover:bg-emerald-700"
            >
              <span>⏱</span> + Add Shift
            </button>
          </div>
        )}

        <button
          onClick={() => setShowFabMenu((prev) => !prev)}
          aria-label="Add new entry"
          className="w-14 h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl shadow-emerald-600/30 flex items-center justify-center text-2xl font-bold transition-all"
        >
          {showFabMenu ? '✕' : '+'}
        </button>
      </div>

      {/* Add Shift Modal */}
      {settings && (
        <EntryForm
          isOpen={showAddShift}
          settings={settings}
          onClose={() => setShowAddShift(false)}
          onSaved={loadData}
        />
      )}

      {/* Edit Entry Modal */}
      {settings && editingEntry && (
        <EntryForm
          isOpen={!!editingEntry}
          initialEntry={editingEntry}
          settings={settings}
          onClose={() => setEditingEntry(null)}
          onSaved={loadData}
        />
      )}

      {/* Add Event Modal */}
      {settings && (
        <EventForm
          isOpen={showAddEvent}
          settings={settings}
          onClose={() => setShowAddEvent(false)}
          onSaved={loadData}
        />
      )}
    </div>
  );
};
