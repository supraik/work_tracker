import React, { useState, useEffect } from 'react';
import type { Entry, Settings } from '../lib/types';
import { calculateShiftHours, checkIsOvernight } from '../lib/calc';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { todayIST, timeIST } from '../lib/time';
import { saveShift, updateEventEntry, deleteEntry, checkShiftOverlap } from '../api/entries';
import { ConfirmDialog } from './ConfirmDialog';
import { useToast } from './Toast';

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
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [overlapWarning, setOverlapWarning] = useState<string | null>(null);
  const { showToast } = useToast();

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
  }, [inTime, outTime, breakMinutes, eventHours, rate, settings, isEventDay]);

  if (!isOpen) return null;

  const handleSave = async (forceSave = false) => {
    if (previewError && !isEventDay) {
      showToast(previewError, 'error');
      return;
    }

    setSaving(true);
    try {
      if (isEventDay && initialEntry) {
        await updateEventEntry(initialEntry.id, Number(eventHours), notes);
        showToast('Event day updated', 'success');
        onSaved();
        onClose();
        return;
      }

      // Check overlap if not forced
      if (!forceSave) {
        const overlap = await checkShiftOverlap(workDate, inTime, outTime, initialEntry?.id);
        if (overlap) {
          setOverlapWarning(overlap);
          setSaving(false);
          return;
        }
      }

      const activeRate = rate !== '' ? Number(rate) : null;
      await saveShift({
        id: initialEntry?.id,
        work_date: workDate,
        in_time: inTime,
        out_time: outTime,
        break_minutes: Number(breakMinutes) || 0,
        rate: activeRate,
        notes: notes.trim() || null,
      });

      showToast(isEditing ? 'Shift updated' : 'Shift logged successfully', 'success');
      onSaved();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error saving shift', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialEntry) return;
    try {
      await deleteEntry(initialEntry.id);
      showToast('Entry deleted', 'success');
      setShowDeleteConfirm(false);
      onSaved();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error deleting entry', 'error');
    }
  };

  const isOvernight = checkIsOvernight(inTime, outTime);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {isEditing
              ? isEventDay
                ? `Edit Event Day (${initialEntry?.work_date})`
                : 'Edit Shift'
              : 'Add Manual Shift'}
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <div className="space-y-4">
          {isEventDay ? (
            <div className="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800 text-xs text-purple-800 dark:text-purple-300">
              Note: This day belongs to event &ldquo;{initialEntry?.event?.name || 'Event'}&rdquo;.
              Editing its hours sets an override so future event updates will not alter this day.
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                Work Date
              </label>
              <input
                type="date"
                required
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
          )}

          {isEventDay ? (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                Hours for this Day
              </label>
              <input
                type="number"
                step="0.25"
                min="0.25"
                max="24"
                value={eventHours}
                onChange={(e) => setEventHours(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
              />
            </div>
          ) : (
            <>
              {/* In and Out Times */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
                    In Time
                  </label>
                  <input
                    type="time"
                    required
                    value={inTime}
                    onChange={(e) => setInTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                      Out Time
                    </label>
                    {isOvernight && (
                      <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                        +1 Overnight
                      </span>
                    )}
                  </div>
                  <input
                    type="time"
                    required
                    value={outTime}
                    onChange={(e) => setOutTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                  />
                </div>
              </div>

              {/* Break Minutes */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Break (Minutes)
                </label>
                <div className="flex gap-2 mb-2 flex-wrap">
                  {[0, 15, 30, 45, 60].map((mins) => (
                    <button
                      type="button"
                      key={mins}
                      onClick={() => setBreakMinutes(mins)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        breakMinutes === mins
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {mins === 0 ? 'No Break' : `${mins}m`}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min="0"
                  max="720"
                  value={breakMinutes}
                  onChange={(e) => setBreakMinutes(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                  placeholder="Custom minutes"
                />
              </div>
            </>
          )}

          {/* Rate Override */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
              Hourly Rate (₹) <span className="text-slate-400 font-normal lowercase">(optional)</span>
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

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1">
              Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Overtime project support"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
            />
          </div>

          {/* Live Preview Box */}
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-emerald-800 dark:text-emerald-300 tracking-wider">
                Calculated Preview
              </p>
              {previewError ? (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                  {previewError}
                </p>
              ) : (
                <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                  {formatHoursDecimal(previewHours)} hrs · {formatCurrency(previewAmount)}
                </p>
              )}
            </div>
            {settings.rounding_minutes > 0 && !isEventDay && (
              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-1 rounded-md">
                Rounded to {settings.rounding_minutes}m
              </span>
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
            disabled={saving || (!!previewError && !isEventDay)}
            onClick={() => handleSave(false)}
            className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-xl shadow-md transition-colors text-sm"
          >
            {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Log Shift'}
          </button>
        </div>
      </div>

      {/* Overlap Warning Dialog */}
      <ConfirmDialog
        isOpen={!!overlapWarning}
        title="Shift Overlap Warning"
        message={`This shift overlaps with an existing shift (${overlapWarning}) on ${workDate}. Do you want to save it anyway?`}
        confirmLabel="Save Anyway"
        cancelLabel="Review Times"
        onConfirm={() => {
          setOverlapWarning(null);
          handleSave(true);
        }}
        onCancel={() => setOverlapWarning(null)}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Entry"
        message="Are you sure you want to delete this entry? This action cannot be undone."
        confirmLabel="Yes, Delete"
        cancelLabel="Cancel"
        isDestructive
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
};
