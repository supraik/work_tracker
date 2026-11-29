import React, { useState, useEffect } from 'react';
import type { EventItem, Settings } from '../lib/types';
import { todayIST, formatIST } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { createEvent, updateEvent, deleteEvent, checkEventDateConflicts } from '../api/events';
import { ConfirmDialog } from './ConfirmDialog';
import { useToast } from './Toast';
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
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [conflictWarning, setConflictWarning] = useState<string[] | null>(null);
  const { showToast } = useToast();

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

  if (!isOpen) return null;

  const handleSave = async (forceSave = false) => {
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

    setSaving(true);
    try {
      if (!forceSave) {
        const conflicts = await checkEventDateConflicts(startDate, endDate, initialEvent?.id);
        if (conflicts.length > 0) {
          setConflictWarning(conflicts);
          setSaving(false);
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
    if (!initialEvent) return;
    try {
      await deleteEvent(initialEvent.id);
      showToast('Event and all its entries deleted', 'success');
      setShowDeleteConfirm(false);
      onSaved();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error deleting event', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {isEditing ? 'Edit Event' : 'Add Multi-Day Event'}
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
              Event Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Wedding Expo / Tech Fest"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                End Date
              </label>
              <input
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                Hours Per Day
              </label>
              <input
                type="number"
                step="0.25"
                min="0.25"
                max="24"
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                Hourly Rate (₹) <span className="text-slate-400 font-normal lowercase">(opt)</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder={`Default: ₹${settings.hourly_rate}`}
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
              Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Stall coordinator duties"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
            />
          </div>

          {/* Live Preview Box */}
          <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800">
            <p className="text-xs font-semibold uppercase text-purple-800 dark:text-purple-300 tracking-wider">
              Event Total Summary
            </p>
            {dateError ? (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 mt-1">
                {dateError}
              </p>
            ) : (
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                {daysCount} {daysCount === 1 ? 'day' : 'days'} × {hoursPerDay} hrs ={' '}
                <span className="text-purple-700 dark:text-purple-400">{formatHoursDecimal(totalHours)} hrs</span>
                {' · '}
                <span className="text-emerald-600 dark:text-emerald-400">{formatCurrency(totalAmount)}</span>
              </p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-2">
          {isEditing && (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="py-3 px-4 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-semibold text-sm hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            >
              Delete
            </button>
          )}

          <button
            type="button"
            disabled={saving || !name.trim() || !!dateError}
            onClick={() => handleSave(false)}
            className="flex-1 py-3 px-4 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-semibold rounded-xl shadow-md transition-colors text-sm"
          >
            {saving ? 'Saving Event...' : isEditing ? 'Save Changes' : 'Create Event'}
          </button>
        </div>
      </div>

      {/* Date Conflicts Warning */}
      <ConfirmDialog
        isOpen={!!conflictWarning}
        title="Existing Entries Detected"
        message={`You already have entries on ${conflictWarning
          ?.map((d) => formatIST(d, 'dd MMM'))
          .join(', ')}. Add the event anyway?`}
        confirmLabel="Add Anyway"
        cancelLabel="Cancel"
        onConfirm={() => {
          setConflictWarning(null);
          handleSave(true);
        }}
        onCancel={() => setConflictWarning(null)}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title={`Delete "${initialEvent?.name}"?`}
        message={`This will delete the event and all ${daysCount} of its logged days. This cannot be undone.`}
        confirmLabel="Yes, Delete All"
        cancelLabel="Cancel"
        isDestructive
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
};
