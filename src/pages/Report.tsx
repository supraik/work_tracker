import React, { useState, useEffect, useCallback } from 'react';
import type { Entry, Settings, ReportItem } from '../lib/types';
import { getMonthEntries } from '../api/entries';
import { getSettings } from '../api/settings';
import { getReportForMonth, markReportAsSent } from '../api/reports';
import { todayIST, formatIST, formatTimeDisplay } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { checkIsOvernight } from '../lib/calc';
import { MonthPicker } from '../components/MonthPicker';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { generateReportPdf } from '../export/pdf';
import { generateReportExcel } from '../export/excel';
import { shareOrDownload } from '../export/share';
import { subMonths, parseISO, format } from 'date-fns';

export const Report: React.FC = () => {
  // Default to previous month
  const prevMonthDefault = format(subMonths(parseISO(`${todayIST().slice(0, 7)}-01`), 1), 'yyyy-MM');
  const [currentMonth, setCurrentMonth] = useState(prevMonthDefault);

  const [entries, setEntries] = useState<Entry[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [reportRecord, setReportRecord] = useState<ReportItem | null>(null);
  const [showEarnings, setShowEarnings] = useState(true);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const { showToast } = useToast();

  const loadData = useCallback(async () => {
    try {
      const [s, data, rep] = await Promise.all([
        getSettings(),
        getMonthEntries(currentMonth),
        getReportForMonth(currentMonth),
      ]);
      setSettings(s);
      if (s) {
        setShowEarnings(s.show_earnings_on_report);
      }
      setEntries(data);
      setReportRecord(rep);
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [currentMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Compute month calculations
  const sortedEntries = [...entries].sort((a, b) => {
    if (a.work_date !== b.work_date) return a.work_date.localeCompare(b.work_date);
    if (a.type !== b.type) return a.type === 'shift' ? -1 : 1;
    return (a.in_time || '').localeCompare(b.in_time || '');
  });

  const openShift = entries.find((e) => e.type === 'shift' && !e.out_time);
  const totalHours = entries.reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
  const totalAmount = entries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const daysWorkedCount = new Set(entries.map((e) => e.work_date)).size;

  const shiftHours = entries
    .filter((e) => e.type === 'shift')
    .reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
  const eventHours = entries
    .filter((e) => e.type === 'event')
    .reduce((sum, e) => sum + (Number(e.hours) || 0), 0);

  // Changed since sent check
  const isChangedSinceSent =
    reportRecord != null &&
    (Math.abs(Number(reportRecord.total_hours) - totalHours) > 0.01 ||
      Math.abs(Number(reportRecord.total_amount) - totalAmount) > 0.01);

  // File naming: Work-Report_<Full-Name>_<YYYY-MM>
  const cleanName = settings?.full_name ? settings.full_name.replace(/\s+/g, '-') : 'User';
  const baseFileName = `Work-Report_${cleanName}_${currentMonth}`;

  const handleSharePdf = async () => {
    if (!settings || entries.length === 0 || openShift) return;
    setGenerating(true);
    try {
      const blob = generateReportPdf(currentMonth, entries, settings, showEarnings);
      await shareOrDownload(blob, `${baseFileName}.pdf`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error sharing PDF', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!settings || entries.length === 0 || openShift) return;
    setGenerating(true);
    try {
      const blob = generateReportPdf(currentMonth, entries, settings, showEarnings);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseFileName}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('PDF downloaded successfully', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error downloading PDF', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadExcel = async () => {
    if (!settings || entries.length === 0 || openShift) return;
    setGenerating(true);
    try {
      const blob = await generateReportExcel(currentMonth, entries, settings, showEarnings);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseFileName}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Excel file downloaded successfully', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error downloading Excel', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkAsSent = async () => {
    try {
      const updated = await markReportAsSent(currentMonth, totalHours, totalAmount);
      setReportRecord(updated);
      showToast('Month marked as sent to employer!', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error updating status', 'error');
    }
  };

  const hasNotes = entries.some((e) => !!e.notes);

  return (
    <div className="max-w-2xl mx-auto px-4 py-5 space-y-4 pb-28">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Monthly Report</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Preview and export your timesheet for your employer
        </p>
      </div>

      {/* Month Picker */}
      <MonthPicker currentMonth={currentMonth} onChange={(m) => setCurrentMonth(m)} />

      {/* Status Bar & Earnings Toggle */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Status:</span>
          {reportRecord ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              ✓ Sent on {formatIST(reportRecord.sent_at, 'dd MMM yyyy')}
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Not sent yet
            </span>
          )}

          {isChangedSinceSent && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
              Changed since sent
            </span>
          )}
        </div>

        <label className="flex items-center gap-2 cursor-pointer self-start sm:self-auto">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Show earnings</span>
          <input
            type="checkbox"
            checked={showEarnings}
            onChange={(e) => setShowEarnings(e.target.checked)}
            className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
          />
        </label>
      </div>

      {/* Open Shift Blocker Warning */}
      {openShift && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-2xl flex items-start gap-3">
          <span className="text-rose-600 text-xl font-bold">⚠️</span>
          <div>
            <p className="font-semibold text-sm text-rose-900 dark:text-rose-200">
              Open shift detected
            </p>
            <p className="text-xs text-rose-700 dark:text-rose-400 mt-0.5">
              Clock out the shift on {formatIST(openShift.work_date, 'dd MMM')} before creating or
              sending the report.
            </p>
          </div>
        </div>
      )}

      {/* Export Action Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={handleSharePdf}
          disabled={loading || generating || entries.length === 0 || !!openShift}
          className="py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5"
        >
          <span>📲</span> Share PDF
        </button>

        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={loading || generating || entries.length === 0 || !!openShift}
          className="py-3 px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-800 dark:text-slate-200 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
        >
          <span>📄</span> PDF
        </button>

        <button
          type="button"
          onClick={handleDownloadExcel}
          disabled={loading || generating || entries.length === 0 || !!openShift}
          className="py-3 px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-800 dark:text-slate-200 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
        >
          <span>📊</span> Excel
        </button>

        <button
          type="button"
          onClick={handleMarkAsSent}
          disabled={loading || entries.length === 0 || !!openShift}
          className="py-3 px-3 rounded-xl border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-40 text-emerald-700 dark:text-emerald-300 font-semibold text-xs transition-colors flex items-center justify-center gap-1"
        >
          <span>✓</span> Mark as Sent
        </button>
      </div>

      {/* On-Screen Table Preview */}
      {loading ? (
        <LoadingSpinner message="Generating report preview..." />
      ) : entries.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 text-slate-400 text-sm">
          No entries found for this month.
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Timesheet Preview ({entries.length} rows)
            </span>
            <span className="text-xs text-slate-400">Matches PDF exactly</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-2">Day</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-2">In</th>
                  <th className="py-2.5 px-2">Out</th>
                  <th className="py-2.5 px-2">Break</th>
                  <th className="py-2.5 px-3 text-right">Hours</th>
                  {showEarnings && (
                    <>
                      <th className="py-2.5 px-3 text-right">Rate</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </>
                  )}
                  {hasNotes && <th className="py-2.5 px-3">Notes</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedEntries.map((entry) => {
                  const isShift = entry.type === 'shift';
                  const isOvernight =
                    isShift && entry.in_time && entry.out_time
                      ? checkIsOvernight(entry.in_time, entry.out_time)
                      : false;

                  return (
                    <tr
                      key={entry.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                        !isShift ? 'bg-purple-50/40 dark:bg-purple-950/20' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {formatIST(entry.work_date, 'dd MMM yyyy')}
                      </td>
                      <td className="py-2.5 px-2 text-slate-500">{formatIST(entry.work_date, 'EEE')}</td>
                      <td className="py-2.5 px-3 font-medium">
                        {isShift ? 'Shift' : `Event: ${entry.event?.name || entry.notes || 'Event'}`}
                      </td>
                      <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">
                        {isShift ? formatTimeDisplay(entry.in_time) : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {isShift ? formatTimeDisplay(entry.out_time, isOvernight) : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-slate-500">
                        {isShift && entry.break_minutes > 0 ? `${entry.break_minutes}m` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                        {formatHoursDecimal(entry.hours)}
                      </td>
                      {showEarnings && (
                        <>
                          <td className="py-2.5 px-3 text-right text-slate-500">
                            {entry.rate != null ? `₹${entry.rate}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(entry.amount)}
                          </td>
                        </>
                      )}
                      {hasNotes && (
                        <td className="py-2.5 px-3 text-slate-500 max-w-[150px] truncate">
                          {entry.notes || ''}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Summary Box */}
          <div className="p-5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">Summary</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <p className="text-slate-500">Days worked:</p>
                <p className="font-bold text-sm text-slate-900 dark:text-white">{daysWorkedCount}</p>
              </div>
              <div>
                <p className="text-slate-500">Shift hours:</p>
                <p className="font-bold text-sm text-slate-900 dark:text-white">
                  {formatHoursDecimal(shiftHours)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Event hours:</p>
                <p className="font-bold text-sm text-slate-900 dark:text-white">
                  {formatHoursDecimal(eventHours)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Total hours:</p>
                <p className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                  {formatHoursDecimal(totalHours)} hrs
                </p>
              </div>
            </div>

            {showEarnings && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                <span className="font-bold text-slate-800 dark:text-slate-200">Total Amount:</span>
                <span className="font-extrabold text-base text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
