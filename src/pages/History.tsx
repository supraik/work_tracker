import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import type { Entry, ReportItem } from '../lib/types';
import { getMonthEntries } from '../api/entries';
import { useSettings } from '../context/AppContext';
import { getReportForMonth } from '../api/reports';
import { todayIST, formatIST } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { MonthPicker } from '../components/MonthPicker';
import { EntryListItem } from '../components/EntryListItem';
import { EntryForm } from '../components/EntryForm';
import { EventForm } from '../components/EventForm';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Icon } from '../components/Icon';

export const History: React.FC = () => {
  const [currentMonth, setCurrentMonth] = useState(todayIST().slice(0, 7));
  const [entries, setEntries] = useState<Entry[]>([]);
  const settings = useSettings();
  const [sentReport, setSentReport] = useState<ReportItem | null>(null);
  const [loading, setLoading] = useState(true);

  // Modals
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [showAddShift, setShowAddShift] = useState(false);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [showFabMenu, setShowFabMenu] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [data, rep] = await Promise.all([
        getMonthEntries(currentMonth),
        getReportForMonth(currentMonth),
      ]);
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

  const daysWorked = datesSorted.filter((d) => groupedEntries[d].some((e) => e.hours !== null)).length;

  return (
    <div className="page">
      <div>
        <MonthPicker currentMonth={currentMonth} onChange={(m) => setCurrentMonth(m)} />
        <p className="num text-[15px] text-ink-2 mt-2">
          {formatHoursDecimal(totalHours)} h<span className="text-ink-3"> · </span>
          {formatCurrency(totalAmount)}
          <span className="text-ink-3 font-sans">
            {' '}
            · {daysWorked} {daysWorked === 1 ? 'day' : 'days'}
          </span>
        </p>
        {sentReport && (
          <p className="text-[13px] text-ink-3 mt-1.5 flex items-center gap-1.5">
            <Icon name="check" size={14} className="text-positive" />
            Report sent {formatIST(sentReport.sent_at, 'd MMM yyyy')}. Changes here will differ from what you sent.
          </p>
        )}
      </div>

      <Link
        to="/events"
        className="card flex items-center gap-3.5 px-4 py-3.5 hover:bg-sunken/60 active:bg-sunken transition-colors"
      >
        <span className="w-9 h-9 rounded-full bg-event-soft text-event flex items-center justify-center">
          <Icon name="event" size={18} />
        </span>
        <span className="flex-1">
          <span className="block text-[15px] font-medium text-ink">Events</span>
          <span className="block text-xs text-ink-3">Multi-day work with fixed hours</span>
        </span>
        <Icon name="chevronRight" size={16} className="text-ink-3" />
      </Link>

      {loading ? (
        <LoadingSpinner message="Loading entries" />
      ) : datesSorted.length === 0 ? (
        <div className="py-14 text-center">
          <p className="font-display text-2xl text-ink">Nothing logged</p>
          <p className="text-sm text-ink-3 mt-1">No shifts or events this month.</p>
          <button type="button" onClick={() => setShowAddShift(true)} className="btn-secondary mt-5">
            <Icon name="plus" size={18} />
            Add a shift
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {datesSorted.map((dateStr) => {
            const dayEntries = groupedEntries[dateStr];
            const dayHours = dayEntries.reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
            return (
              <section key={dateStr}>
                <div className="section-title flex items-center justify-between">
                  <span>{formatIST(dateStr, 'EEE d MMM')}</span>
                  <span className="num">{formatHoursDecimal(dayHours)}h</span>
                </div>
                <div className="list">
                  {dayEntries.map((entry) => (
                    <EntryListItem key={entry.id} entry={entry} onSelect={(selected) => setEditingEntry(selected)} />
                  ))}
                </div>
              </section>
            );
          })}

          <div className="flex items-baseline justify-between px-1 pt-2 border-t border-line">
            <span className="text-[13px] text-ink-3 pt-3">
              Month total · {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
            </span>
            <span className="num text-[15px] text-ink">
              {formatHoursDecimal(totalHours)} h · {formatCurrency(totalAmount)}
            </span>
          </div>
        </div>
      )}

      {/* Floating add button + menu */}
      {showFabMenu && (
        <div className="fixed inset-0 z-30 bg-canvas/60 backdrop-blur-[2px] animate-fade-in" onClick={() => setShowFabMenu(false)} />
      )}
      <div className="fixed z-40 right-5 sm:right-[calc(50%-17rem)] bottom-[calc(6.5rem+env(safe-area-inset-bottom))] flex flex-col items-end gap-2">
        {showFabMenu && (
          <div className="card p-1.5 flex flex-col min-w-[180px] shadow-dock animate-slide-up" role="menu">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setShowFabMenu(false);
                setShowAddShift(true);
              }}
              className="flex items-center gap-3 h-12 px-3 rounded-2xl text-[15px] text-ink hover:bg-sunken"
            >
              <Icon name="today" size={19} />
              Shift
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setShowFabMenu(false);
                setShowAddEvent(true);
              }}
              className="flex items-center gap-3 h-12 px-3 rounded-2xl text-[15px] text-ink hover:bg-sunken"
            >
              <Icon name="event" size={19} className="text-event" />
              Event
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setShowFabMenu((prev) => !prev)}
          aria-label={showFabMenu ? 'Close menu' : 'Add entry'}
          aria-expanded={showFabMenu}
          className="w-14 h-14 rounded-full bg-ink text-canvas shadow-dock flex items-center justify-center transition-transform active:scale-95"
        >
          <Icon name="plus" size={24} strokeWidth={1.8} className={`transition-transform duration-200 ${showFabMenu ? 'rotate-45' : ''}`} />
        </button>
      </div>

      <EntryForm isOpen={showAddShift} settings={settings} onClose={() => setShowAddShift(false)} onSaved={loadData} />

      {editingEntry && (
        <EntryForm
          isOpen={!!editingEntry}
          initialEntry={editingEntry}
          settings={settings}
          onClose={() => setEditingEntry(null)}
          onSaved={loadData}
        />
      )}

      <EventForm isOpen={showAddEvent} settings={settings} onClose={() => setShowAddEvent(false)} onSaved={loadData} />
    </div>
  );
};
