import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Entry } from '../lib/types';
import { getOpenShift, clockIn, clockOut, getTodayEntries, getMonthMiniSummary } from '../api/entries';
import { useSettings } from '../context/AppContext';
import { todayIST, timeIST, formatIST, elapsedSecondsIST, formatClock } from '../lib/time';
import { calculateShiftHours } from '../lib/calc';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { EntryListItem } from '../components/EntryListItem';
import { EntryForm } from '../components/EntryForm';
import { EventForm } from '../components/EventForm';
import { DayTimeline } from '../components/DayTimeline';
import { Sheet } from '../components/Sheet';
import { Icon } from '../components/Icon';
import { Skeleton } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { useOnline } from '../lib/useOnline';

const BREAK_CHIPS = [0, 15, 30, 45, 60];

/** Ticks every second; returns the current Date. */
function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export const Today: React.FC = () => {
  const settings = useSettings();
  const online = useOnline();
  const now = useNow();
  const { showToast } = useToast();

  const [openShift, setOpenShift] = useState<Entry | null>(null);
  const [todayEntries, setTodayEntries] = useState<Entry[]>([]);
  const [monthSummary, setMonthSummary] = useState({ totalHours: 0, totalAmount: 0 });
  const [loading, setLoading] = useState(true);

  const [showManualForm, setShowManualForm] = useState(false);
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [showClockOutSheet, setShowClockOutSheet] = useState(false);
  const [selectedBreak, setSelectedBreak] = useState(0);
  const [customBreak, setCustomBreak] = useState('');
  const [clockingIn, setClockingIn] = useState(false);
  const [clockingOut, setClockingOut] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [oShift, tEntries, mSummary] = await Promise.all([
        getOpenShift(),
        getTodayEntries(),
        getMonthMiniSummary(),
      ]);
      setOpenShift(oShift);
      setTodayEntries(tEntries);
      setMonthSummary(mSummary);
    } catch (err: unknown) {
      console.error(err);
      showToast("Couldn't load today. Check your connection.", 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
    // Refresh when the app returns to the foreground (e.g. reopened next morning)
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadData();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loadData]);

  const handleClockIn = async () => {
    if (clockingIn) return;
    setClockingIn(true);
    try {
      const entry = await clockIn();
      setOpenShift(entry); // optimistic: switch the UI immediately
      if (navigator.vibrate) navigator.vibrate(12);
      showToast(`Clocked in at ${timeIST()}`, 'success');
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not clock in', 'error');
    } finally {
      setClockingIn(false);
    }
  };

  const openClockOut = () => {
    setSelectedBreak(settings.default_break_minutes || 0);
    setCustomBreak(BREAK_CHIPS.includes(settings.default_break_minutes || 0) ? '' : String(settings.default_break_minutes));
    setShowClockOutSheet(true);
  };

  const breakMins = customBreak !== '' ? parseInt(customBreak, 10) || 0 : selectedBreak;

  // Live preview of what clocking out right now would record
  let preview: { hours: number; amount: number } | null = null;
  let previewError: string | null = null;
  if (openShift?.in_time) {
    try {
      const r = calculateShiftHours(
        openShift.in_time,
        timeIST(now),
        breakMins,
        settings.rounding_minutes,
        Number(openShift.rate ?? settings.hourly_rate),
      );
      preview = { hours: r.hours, amount: r.amount };
    } catch (e) {
      previewError = e instanceof Error ? e.message : 'Check the break length';
    }
  }

  const handleConfirmClockOut = async () => {
    if (!openShift || clockingOut || previewError) return;
    setClockingOut(true);
    try {
      const completed = await clockOut(openShift.id, breakMins);
      if (navigator.vibrate) navigator.vibrate([10, 40, 10]);
      showToast(`Clocked out · ${formatHoursDecimal(completed.hours)} h logged`, 'success');
      setShowClockOutSheet(false);
      setOpenShift(null);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not clock out', 'error');
    } finally {
      setClockingOut(false);
    }
  };

  const todayDateStr = todayIST(now);

  // Reload when the IST date rolls over while the screen is open (midnight),
  // so "today" entries and "<Month> so far" totals switch with the header.
  const shownDate = useRef(todayDateStr);
  useEffect(() => {
    if (shownDate.current === todayDateStr) return;
    shownDate.current = todayDateStr;
    loadData();
  }, [todayDateStr, loadData]);

  const isForgotToClockOut = !!openShift && openShift.work_date < todayDateStr;
  const nowMinutes = (() => {
    const [h, m] = timeIST(now).split(':');
    return parseInt(h, 10) * 60 + parseInt(m, 10);
  })();
  const elapsed = openShift?.in_time ? elapsedSecondsIST(openShift.work_date, openShift.in_time, now) : 0;
  const todaysShiftsForTimeline = todayEntries.filter((e) => e.work_date === todayDateStr);

  return (
    <div className="page">
      {/* Date */}
      <header>
        <p className="text-[15px] text-ink-3">{formatIST(todayDateStr, 'EEEE')}</p>
        <h1 className="page-title">{formatIST(todayDateStr, 'd MMMM')}</h1>
      </header>

      {/* Forgot to clock out */}
      {isForgotToClockOut && openShift && (
        <button
          type="button"
          onClick={() => setEditingEntry(openShift)}
          className="w-full text-left flex items-start gap-3 p-4 rounded-card bg-warn-soft text-warn animate-slide-up"
        >
          <Icon name="alert" size={20} className="mt-0.5" />
          <span className="flex-1">
            <span className="block text-[15px] font-medium">
              You didn&apos;t clock out on {formatIST(openShift.work_date, 'EEE d MMM')}
            </span>
            <span className="block text-sm opacity-80 mt-0.5">Tap to set the out time</span>
          </span>
          <Icon name="chevronRight" size={18} className="mt-0.5" />
        </button>
      )}

      {/* Clock */}
      {loading ? (
        <Skeleton className="h-[264px] !rounded-card" />
      ) : (
        <section className="card p-6 animate-fade-in" aria-label="Clock">
          {openShift ? (
            <>
              <div className="flex items-center gap-2 text-sm text-ink-2">
                <span className="w-2 h-2 rounded-full bg-accent animate-breathe" aria-hidden="true" />
                On the clock since <span className="num text-ink">{openShift.in_time?.slice(0, 5)}</span>
              </div>
              <p className="num text-[64px] leading-none font-light text-ink mt-5 mb-6" role="timer" aria-live="off">
                {formatClock(elapsed)}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-ink-2">
                {todaysShiftsForTimeline.length > 0 ? 'Back at it?' : 'Ready when you are'}
              </p>
              <p className="num text-[64px] leading-none font-light text-ink mt-5 mb-6">{timeIST(now)}</p>
            </>
          )}

          <DayTimeline entries={todaysShiftsForTimeline} nowMinutes={nowMinutes} />

          <div className="mt-6">
            {openShift ? (
              <div className="space-y-1">
                <button type="button" onClick={openClockOut} disabled={!online} className="btn-primary btn-lg w-full">
                  Clock out
                </button>
                <button type="button" onClick={() => setEditingEntry(openShift)} className="btn-ghost w-full text-sm">
                  Edit start time
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleClockIn}
                disabled={clockingIn || !online}
                className="btn-primary btn-lg w-full"
              >
                {clockingIn ? 'Clocking in…' : 'Clock in'}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => setShowManualForm(true)} disabled={!online} className="btn-secondary">
          <Icon name="plus" size={18} /> Add shift
        </button>
        <button type="button" onClick={() => setShowEventForm(true)} disabled={!online} className="btn-secondary">
          <Icon name="event" size={18} /> Add event
        </button>
      </div>

      {/* Month so far */}
      <section aria-label="This month">
        <h2 className="section-title">{formatIST(todayDateStr, 'MMMM')} so far</h2>
        <div className="card grid grid-cols-2 divide-x divide-line">
          <div className="p-4">
            <p className="text-[13px] text-ink-3">Hours</p>
            <p className="num text-2xl text-ink mt-1.5">{loading ? '—' : formatHoursDecimal(monthSummary.totalHours)}</p>
          </div>
          <div className="p-4">
            <p className="text-[13px] text-ink-3">Earned</p>
            <p className="num text-2xl text-ink mt-1.5">{loading ? '—' : formatCurrency(monthSummary.totalAmount)}</p>
          </div>
        </div>
      </section>

      {/* Today's entries */}
      <section aria-label="Today's entries">
        <h2 className="section-title">Today</h2>
        {loading ? (
          <Skeleton className="h-16 !rounded-card" />
        ) : todayEntries.length === 0 ? (
          <p className="card px-4 py-5 text-sm text-ink-3 text-center">Nothing logged yet today.</p>
        ) : (
          <div className="list">
            {todayEntries.map((entry) => (
              <EntryListItem key={entry.id} entry={entry} onSelect={(selected) => setEditingEntry(selected)} />
            ))}
          </div>
        )}
      </section>

      {/* Clock-out sheet */}
      <Sheet
        isOpen={showClockOutSheet}
        onClose={() => setShowClockOutSheet(false)}
        title="Clock out"
        subtitle={
          openShift?.in_time && (
            <span className="num">
              {openShift.in_time.slice(0, 5)} → {timeIST(now)}
            </span>
          )
        }
        footer={
          <button
            type="button"
            onClick={handleConfirmClockOut}
            disabled={clockingOut || !!previewError}
            className="btn-primary btn-lg w-full"
          >
            {clockingOut ? 'Saving…' : 'Confirm'}
          </button>
        }
      >
        <p className="label">Break taken</p>
        <div className="flex flex-wrap gap-2">
          {BREAK_CHIPS.map((mins) => (
            <button
              type="button"
              key={mins}
              aria-pressed={selectedBreak === mins && customBreak === ''}
              onClick={() => {
                setSelectedBreak(mins);
                setCustomBreak('');
              }}
              className={`chip num ${selectedBreak === mins && customBreak === '' ? 'chip-active' : ''}`}
            >
              {mins === 0 ? 'None' : `${mins}m`}
            </button>
          ))}
        </div>
        <label htmlFor="custom-break" className="label mt-5">
          Or enter minutes
        </label>
        <input
          id="custom-break"
          type="number"
          inputMode="numeric"
          min="0"
          max="720"
          placeholder="e.g. 20"
          value={customBreak}
          onChange={(e) => setCustomBreak(e.target.value)}
          className="input num"
        />

        <div className="mt-5 rounded-2xl bg-sunken px-4 py-3.5 flex items-center justify-between" aria-live="polite">
          {previewError ? (
            <span className="text-sm text-danger">{previewError}</span>
          ) : (
            preview && (
              <>
                <span className="text-sm text-ink-2">You&apos;ll log</span>
                <span className="num text-ink">
                  {formatHoursDecimal(preview.hours)} h <span className="text-ink-3">·</span> {formatCurrency(preview.amount)}
                </span>
              </>
            )
          )}
        </div>
      </Sheet>

      <EntryForm isOpen={showManualForm} settings={settings} onClose={() => setShowManualForm(false)} onSaved={loadData} />

      {editingEntry && (
        <EntryForm
          isOpen={!!editingEntry}
          initialEntry={editingEntry}
          settings={settings}
          onClose={() => setEditingEntry(null)}
          onSaved={loadData}
        />
      )}

      <EventForm isOpen={showEventForm} settings={settings} onClose={() => setShowEventForm(false)} onSaved={loadData} />
    </div>
  );
};
