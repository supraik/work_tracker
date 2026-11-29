import React, { useState, useEffect, useRef } from 'react';
import type { Entry, Settings } from '../lib/types';
import { calculateShiftHours, checkIsOvernight } from '../lib/calc';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { todayIST, timeIST, formatIST } from '../lib/time';
import { saveShift, updateEventEntry, deleteEntry, checkShiftOverlap } from '../api/entries';
import { useConfirm } from './ConfirmDialog';
import { getSentReports } from '../api/reports';
import { monthsOf, sentReportsForDates, sentMonthWarning } from '../lib/warnings';
import { useToast } from './Toast';
import { Sheet } from './Sheet';
import { Icon } from './Icon';

interface EntryFormProps {
  initialEntry?: Entry | null;
  settings: Settings;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const EntryForm: React.FC<EntryFormProps> = ({
  initialEntry,
  settings,
  isOpen,
  onClose,
  onSaved,
}) => {
  const isEditing = !!initialEntry;
  const isEventDay = initialEntry?.type === 'event';
  // A shift still running today (opened via "Edit start time"): editing it must not clock it out.
  // A shift left open on an EARLIER day is the "forgot to clock out" case and needs an out time.
  const isRunningShift =
    !!initialEntry && initialEntry.type === 'shift' && !initialEntry.out_time && initialEntry.work_date >= todayIST();

  const [workDate, setWorkDate] = useState(todayIST());
  const [inTime, setInTime] = useState('09:30');
  const [outTime, setOutTime] = useState('17:30');
  const [breakMinutes, setBreakMinutes] = useState(settings.default_break_minutes || 0);
  const [eventHours, setEventHours] = useState(8);
  const [rate, setRate] = useState<number | string>('');
  const [notes, setNotes] = useState('');
  
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewHours, setPreviewHours] = useState<number>(0);
  const [previewAmount, setPreviewAmount] = useState<number>(0);

  const [saving, setSaving] = useState(false);
  const [checkingDelete, setCheckingDelete] = useState(false);
  const { ask, dialog: confirmDialog } = useConfirm();
  const { showToast } = useToast();

  /** Spec §4.6: warning text if any of these dates fall in a month already reported. */
  const sentWarningFor = async (dates: string[]): Promise<string | null> => {
    const reports = await getSentReports(monthsOf(dates));
    return sentMonthWarning(sentReportsForDates(dates, reports));
  };

  useEffect(() => {
    if (initialEntry) {
      setWorkDate(initialEntry.work_date);
      setInTime(initialEntry.in_time ? initialEntry.in_time.slice(0, 5) : '09:30');
      setOutTime(initialEntry.out_time ? initialEntry.out_time.slice(0, 5) : timeIST());
      setBreakMinutes(initialEntry.break_minutes || 0);
      setEventHours(Number(initialEntry.hours) || 8);
      setRate(initialEntry.rate !== null && initialEntry.rate !== undefined ? initialEntry.rate : '');
      setNotes(initialEntry.notes || '');
    } else {
      setWorkDate(todayIST());
      setInTime('09:30');
      setOutTime(timeIST());
      setBreakMinutes(settings.default_break_minutes || 0);
      setRate('');
      setNotes('');
    }
  }, [initialEntry, settings, isOpen]);

  // Live calculation preview
  useEffect(() => {
    if (isEventDay) {
      setPreviewError(null);
      const h = Number(eventHours) || 0;
      const r = rate !== '' ? Number(rate) : settings.hourly_rate;
      setPreviewHours(h);
      setPreviewAmount(Math.round(h * r * 100) / 100);
      return;
    }

    if (isRunningShift) {
      setPreviewHours(0);
      setPreviewAmount(0);
      if (!inTime) setPreviewError('Enter a start time');
      else if (inTime > timeIST()) setPreviewError("Start time can't be later than now");
      else setPreviewError(null);
      return;
    }

    try {
      if (!inTime || !outTime) {
        setPreviewError('Enter in and out times');
        return;
      }
      const r = rate !== '' ? Number(rate) : settings.hourly_rate;
      const result = calculateShiftHours(
        inTime,
        outTime,
        breakMinutes,
        settings.rounding_minutes,
        r
      );
      setPreviewError(null);
      setPreviewHours(result.hours);
      setPreviewAmount(result.amount);
    } catch (err: unknown) {
      setPreviewError(err instanceof Error ? err.message : 'Invalid time values');
      setPreviewHours(0);
      setPreviewAmount(0);
    }
  }, [inTime, outTime, breakMinutes, eventHours, rate, settings, isEventDay, isRunningShift]);


  type SaveCheck = 'sent' | 'overlap';

  // Guards against overlapping saves (fast double taps): only one save runs at a time.
  const inFlight = useRef(false);
  const handleSave = async (skip: SaveCheck[] = []) => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await doSave(skip);
    } finally {
      inFlight.current = false;
    }
  };

  const doSave = async (skip: SaveCheck[]) => {
    if (previewError && !isEventDay) {
      showToast(previewError, 'error');
      return;
    }

    setSaving(true);
    try {
      // 1. Changing a month whose report was already sent? (old and new date, if moved)
      if (!skip.includes('sent')) {
        const dates = isEventDay && initialEntry ? [initialEntry.work_date] : [workDate];
        if (initialEntry && !isEventDay) dates.push(initialEntry.work_date);
        const warning = await sentWarningFor(dates);
        if (warning) {
          ask({
            title: 'Report already sent',
            message: warning,
            confirmLabel: 'Save anyway',
            onConfirm: () => void handleSave([...skip, 'sent']),
          });
          return;
        }
      }

      if (isEventDay && initialEntry) {
        await updateEventEntry(initialEntry.id, Number(eventHours), notes);
        showToast('Event day updated', 'success');
        onSaved();
        onClose();
        return;
      }

      // 2. Overlaps another shift that day?
      if (!skip.includes('overlap')) {
        const overlap = await checkShiftOverlap(workDate, inTime, isRunningShift ? timeIST() : outTime, initialEntry?.id);
        if (overlap) {
          ask({
            title: 'Overlapping shift',
            message: `This overlaps with ${overlap} on ${formatIST(workDate, 'd MMM')}. Save anyway?`,
            confirmLabel: 'Save anyway',
            cancelLabel: 'Review times',
            onConfirm: () => void handleSave([...skip, 'overlap']),
          });
          return;
        }
      }

      const activeRate = rate !== '' ? Number(rate) : null;
      await saveShift({
        id: initialEntry?.id,
        work_date: workDate,
        in_time: inTime,
        out_time: isRunningShift ? null : outTime, // keep a running shift running
        break_minutes: isRunningShift ? initialEntry?.break_minutes || 0 : Number(breakMinutes) || 0,
        rate: activeRate,
        notes: notes.trim() || null,
      });

      showToast(isRunningShift ? 'Start time updated' : isEditing ? 'Shift updated' : 'Shift logged successfully', 'success');
      onSaved();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error saving shift', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialEntry || inFlight.current) return;
    inFlight.current = true;
    setSaving(true); // disables Save and Delete while the delete runs
    try {
      await deleteEntry(initialEntry.id);
      showToast('Entry deleted', 'success');
      onSaved();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error deleting entry', 'error');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  const requestDelete = async () => {
    if (!initialEntry || checkingDelete || inFlight.current) return;
    setCheckingDelete(true);
    try {
      const warning = await sentWarningFor([initialEntry.work_date]);
      ask({
        title: 'Delete this entry?',
        message: warning ? `${warning} This can't be undone.` : "This can't be undone.",
        confirmLabel: 'Delete',
        isDestructive: true,
        onConfirm: () => void handleDelete(),
      });
    } finally {
      setCheckingDelete(false);
    }
  };

  const isOvernight = checkIsOvernight(inTime, outTime);
  const title = isRunningShift ? 'Edit start time' : isEditing ? (isEventDay ? 'Edit event day' : 'Edit shift') : 'Add shift';

  return (
    <>
      <Sheet
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        subtitle={isEventDay ? `${initialEntry?.event?.name || 'Event'} · ${initialEntry?.work_date}` : undefined}
        footer={
          <>
            {isEditing && (
              <button
                type="button"
                onClick={() => void requestDelete()}
                disabled={checkingDelete || saving}
                className="btn-ghost text-danger hover:text-danger hover:bg-danger-soft"
              >
                <Icon name="trash" size={18} />
                Delete
              </button>
            )}
            <button
              type="button"
              disabled={saving || (!!previewError && !isEventDay)}
              onClick={() => void handleSave()}
              className="btn-primary flex-1"
            >
              {saving ? 'Saving…' : isRunningShift ? 'Save start time' : isEditing ? 'Save changes' : 'Log shift'}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {isEventDay ? (
            <>
              <p className="text-sm text-ink-2 leading-relaxed px-4 py-3 rounded-2xl bg-event-soft">
                This day belongs to the event &ldquo;{initialEntry?.event?.name || 'Event'}&rdquo;. Changing its hours
                means it will no longer follow the event&apos;s default hours.
              </p>
              <div>
                <label htmlFor="ef-hours" className="label">
                  Hours for this day
                </label>
                <input
                  id="ef-hours"
                  type="number"
                  inputMode="decimal"
                  step="0.25"
                  min="0.25"
                  max="24"
                  value={eventHours}
                  onChange={(e) => setEventHours(parseFloat(e.target.value) || 0)}
                  className="input num"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="ef-date" className="label">
                  Date
                </label>
                <input
                  id="ef-date"
                  type="date"
                  required
                  value={workDate}
                  disabled={isRunningShift}
                  onChange={(e) => setWorkDate(e.target.value)}
                  className="input num disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ef-in" className="label">
                    In
                  </label>
                  <input
                    id="ef-in"
                    type="time"
                    required
                    value={inTime}
                    onChange={(e) => setInTime(e.target.value)}
                    className="input num"
                  />
                </div>
                {isRunningShift ? (
                  <div>
                    <span className="label">Out</span>
                    <p className="h-12 px-4 rounded-2xl border border-dashed border-line flex items-center gap-2 text-sm text-ink-2">
                      <span className="w-2 h-2 rounded-full bg-accent animate-breathe" aria-hidden="true" />
                      Still running
                    </p>
                  </div>
                ) : (
                <div>
                  <label htmlFor="ef-out" className="label flex items-center justify-between">
                    <span>Out</span>
                    {isOvernight && <span className="tag bg-accent-soft text-accent">next day</span>}
                  </label>
                  <input
                    id="ef-out"
                    type="time"
                    required
                    value={outTime}
                    onChange={(e) => setOutTime(e.target.value)}
                    className="input num"
                  />
                </div>
                )}
              </div>

              {!isRunningShift && (
              <div>
                <span className="label">Break</span>
                <div className="flex gap-2 flex-wrap">
                  {[0, 15, 30, 45, 60].map((mins) => (
                    <button
                      type="button"
                      key={mins}
                      onClick={() => setBreakMinutes(mins)}
                      aria-pressed={breakMinutes === mins}
                      className={`chip ${breakMinutes === mins ? 'chip-active' : ''}`}
                    >
                      {mins === 0 ? 'None' : `${mins}m`}
                    </button>
                  ))}
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="720"
                    aria-label="Custom break in minutes"
                    value={[0, 15, 30, 45, 60].includes(breakMinutes) ? '' : breakMinutes}
                    onChange={(e) => setBreakMinutes(parseInt(e.target.value, 10) || 0)}
                    placeholder="Other"
                    className="input num h-10 w-24 rounded-full px-4 text-sm"
                  />
                </div>
              </div>
              )}
            </>
          )}

          <div>
            <label htmlFor="ef-rate" className="label">
              Hourly rate <span className="text-ink-3 font-normal">· optional</span>
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-3">₹</span>
              <input
                id="ef-rate"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder={String(settings.hourly_rate)}
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="input num pl-8"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ef-notes" className="label">
              Notes <span className="text-ink-3 font-normal">· optional</span>
            </label>
            <input
              id="ef-notes"
              type="text"
              placeholder="e.g. Overtime project support"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input"
            />
          </div>

          <div className="rounded-2xl bg-sunken px-4 py-3.5 flex items-center justify-between gap-3" aria-live="polite">
            {previewError ? (
              <p className="text-sm text-danger">{previewError}</p>
            ) : isRunningShift ? (
              <p className="text-sm text-ink-2">
                Still running · started <span className="num text-ink">{inTime}</span>. You&apos;ll pick a break when you clock out.
              </p>
            ) : (
              <p className="num text-[17px] text-ink">
                {formatHoursDecimal(previewHours)} h<span className="text-ink-3"> · </span>
                {formatCurrency(previewAmount)}
              </p>
            )}
            {settings.rounding_minutes > 0 && !isEventDay && (
              <span className="text-xs text-ink-3 whitespace-nowrap">Rounded to {settings.rounding_minutes}m</span>
            )}
          </div>
        </div>
      </Sheet>

      {confirmDialog}
    </>
  );
};
