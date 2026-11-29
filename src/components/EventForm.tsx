import React, { useState, useEffect, useRef } from 'react';
import type { EventItem, Settings } from '../lib/types';
import { todayIST } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { createEvent, updateEvent, deleteEvent, checkEventDateConflicts } from '../api/events';
import { useConfirm } from './ConfirmDialog';
import { getSentReports } from '../api/reports';
import { datesInRange, removedDays, monthsOf, sentReportsForDates, sentMonthWarning, formatDayList } from '../lib/warnings';
import { useToast } from './Toast';
import { Sheet } from './Sheet';
import { Icon } from './Icon';
import { differenceInCalendarDays, parseISO } from 'date-fns';

interface EventFormProps {
  initialEvent?: EventItem | null;
  settings: Settings;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const EventForm: React.FC<EventFormProps> = ({
  initialEvent,
  settings,
  isOpen,
  onClose,
  onSaved,
}) => {
  const isEditing = !!initialEvent;
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(todayIST());
  const [endDate, setEndDate] = useState(todayIST());
  const [hoursPerDay, setHoursPerDay] = useState(8);
  const [rate, setRate] = useState<number | string>('');
  const [notes, setNotes] = useState('');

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
    if (initialEvent) {
      setName(initialEvent.name);
      setStartDate(initialEvent.start_date);
      setEndDate(initialEvent.end_date);
      setHoursPerDay(Number(initialEvent.hours_per_day) || 8);
      setRate(initialEvent.rate !== null && initialEvent.rate !== undefined ? initialEvent.rate : '');
      setNotes(initialEvent.notes || '');
    } else {
      setName('');
      setStartDate(todayIST());
      setEndDate(todayIST());
      setHoursPerDay(8);
      setRate('');
      setNotes('');
    }
  }, [initialEvent, isOpen]);

  // When start date changes on new event, update end date if it was matching
  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    if (!isEditing || endDate < val) {
      setEndDate(val);
    }
  };

  // Calculate days & preview
  let daysCount = 0;
  let totalHours = 0;
  let totalAmount = 0;
  let dateError: string | null = null;

  try {
    if (endDate < startDate) {
      dateError = 'End date cannot be before start date';
    } else {
      const start = parseISO(startDate);
      const end = parseISO(endDate);
      const diff = differenceInCalendarDays(end, start);
      if (diff > 60) {
        dateError = 'Events can be at most 61 days';
      } else {
        daysCount = diff + 1;
        totalHours = daysCount * (Number(hoursPerDay) || 0);
        const effectiveRate = rate !== '' ? Number(rate) : settings.hourly_rate;
        totalAmount = Math.round(totalHours * effectiveRate * 100) / 100;
      }
    }
  } catch {
    dateError = 'Invalid date range';
  }

  type SaveCheck = 'shrink' | 'sent' | 'conflict';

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
    if (!name.trim()) {
      showToast('Event name is required', 'error');
      return;
    }

    if (dateError) {
      showToast(dateError, 'error');
      return;
    }

    if (hoursPerDay <= 0 || hoursPerDay > 24) {
      showToast('Hours per day must be between 0.25 and 24', 'error');
      return;
    }

    // 1. Spec §9: shortening an event deletes the days outside the new range
    if (isEditing && initialEvent && !skip.includes('shrink')) {
      const removed = removedDays(initialEvent.start_date, initialEvent.end_date, startDate, endDate);
      if (removed.length > 0) {
        ask({
          title: `This removes ${removed.length} ${removed.length === 1 ? 'day' : 'days'}`,
          message: `${formatDayList(removed)} will be deleted from ${initialEvent.name}, including any hours you edited on ${removed.length === 1 ? 'that day' : 'those days'}.`,
          confirmLabel: removed.length === 1 ? 'Remove day' : 'Remove days',
          cancelLabel: 'Keep them',
          isDestructive: true,
          onConfirm: () => void handleSave([...skip, 'shrink']),
        });
        return;
      }
    }

    setSaving(true);
    try {
      // 2. Touches a month whose report was already sent? (old and new range)
      if (!skip.includes('sent')) {
        const dates = datesInRange(startDate, endDate);
        if (initialEvent) dates.push(...datesInRange(initialEvent.start_date, initialEvent.end_date));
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

      // 3. Other entries already on these dates?
      if (!skip.includes('conflict')) {
        const conflicts = await checkEventDateConflicts(startDate, endDate, initialEvent?.id);
        if (conflicts.length > 0) {
          ask({
            title: 'You already have entries',
            message: `You already have entries on ${formatDayList(conflicts, 6)}. ${isEditing ? 'Save' : 'Add'} the event anyway?`,
            confirmLabel: isEditing ? 'Save anyway' : 'Add anyway',
            onConfirm: () => void handleSave([...skip, 'conflict']),
          });
          return;
        }
      }

      const activeRate = rate !== '' ? Number(rate) : null;
      if (isEditing && initialEvent) {
        await updateEvent(initialEvent.id, {
          name: name.trim(),
          start_date: startDate,
          end_date: endDate,
          hours_per_day: Number(hoursPerDay),
          rate: activeRate,
          notes: notes.trim() || null,
        });
        showToast('Event updated successfully', 'success');
      } else {
        await createEvent({
          name: name.trim(),
          start_date: startDate,
          end_date: endDate,
          hours_per_day: Number(hoursPerDay),
          rate: activeRate,
          notes: notes.trim() || null,
        });
        showToast(`Event created with ${daysCount} days!`, 'success');
      }

      onSaved();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error saving event', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialEvent || inFlight.current) return;
    inFlight.current = true;
    setSaving(true); // disables Save and Delete while the delete runs
    try {
      await deleteEvent(initialEvent.id);
      showToast('Event and all its entries deleted', 'success');
      onSaved();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error deleting event', 'error');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  const requestDelete = async () => {
    if (!initialEvent || checkingDelete || inFlight.current) return;
    setCheckingDelete(true);
    try {
      const days = datesInRange(initialEvent.start_date, initialEvent.end_date);
      const warning = await sentWarningFor(days);
      const base = `This deletes the event and its ${days.length} ${days.length === 1 ? 'day' : 'days'}. It can't be undone.`;
      ask({
        title: `Delete ${initialEvent.name}?`,
        message: warning ? `${warning} ${base}` : base,
        confirmLabel: 'Delete',
        isDestructive: true,
        onConfirm: () => void handleDelete(),
      });
    } finally {
      setCheckingDelete(false);
    }
  };

  return (
    <>
      <Sheet
        isOpen={isOpen}
        onClose={onClose}
        title={isEditing ? 'Edit event' : 'New event'}
        subtitle="Fixed hours for each day"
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
              disabled={saving || !name.trim() || !!dateError}
              onClick={() => void handleSave()}
              className="btn-primary flex-1"
            >
              {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create event'}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <label htmlFor="ev-name" className="label">
              Name
            </label>
            <input
              id="ev-name"
              type="text"
              required
              placeholder="e.g. Wedding Expo"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ev-start" className="label">
                Starts
              </label>
              <input
                id="ev-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="input num"
              />
            </div>
            <div>
              <label htmlFor="ev-end" className="label">
                Ends
              </label>
              <input
                id="ev-end"
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input num"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ev-hours" className="label">
                Hours per day
              </label>
              <input
                id="ev-hours"
                type="number"
                inputMode="decimal"
                step="0.25"
                min="0.25"
                max="24"
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(parseFloat(e.target.value) || 0)}
                className="input num"
              />
            </div>
            <div>
              <label htmlFor="ev-rate" className="label">
                Rate <span className="text-ink-3 font-normal">· optional</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-3">₹</span>
                <input
                  id="ev-rate"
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
          </div>

          <div>
            <label htmlFor="ev-notes" className="label">
              Notes <span className="text-ink-3 font-normal">· optional</span>
            </label>
            <input
              id="ev-notes"
              type="text"
              placeholder="e.g. Stall coordinator duties"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input"
            />
          </div>

          <div className="rounded-2xl bg-event-soft px-4 py-3.5" aria-live="polite">
            {dateError ? (
              <p className="text-sm text-danger">{dateError}</p>
            ) : (
              <>
                <p className="text-xs text-ink-2">
                  {daysCount} {daysCount === 1 ? 'day' : 'days'} × {hoursPerDay}h
                </p>
                <p className="num text-[17px] text-ink mt-0.5">
                  {formatHoursDecimal(totalHours)} h<span className="text-ink-3"> · </span>
                  {formatCurrency(totalAmount)}
                </p>
              </>
            )}
          </div>
        </div>
      </Sheet>

      {confirmDialog}
    </>
  );
};
