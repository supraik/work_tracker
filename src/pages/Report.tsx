import React, { useState, useEffect, useCallback } from 'react';
import type { Entry, ReportItem } from '../lib/types';
import { getMonthEntries } from '../api/entries';
import { useSettings } from '../context/AppContext';
import { getReportForMonth, markReportAsSent } from '../api/reports';
import { todayIST, formatIST, formatTimeDisplay } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { checkIsOvernight } from '../lib/calc';
import { MonthPicker } from '../components/MonthPicker';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Icon } from '../components/Icon';
import { Switch } from '../components/Switch';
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
  const settings = useSettings();
  const [reportRecord, setReportRecord] = useState<ReportItem | null>(null);
  const [showEarnings, setShowEarnings] = useState(settings.show_earnings_on_report);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const { showToast } = useToast();

  const loadData = useCallback(async () => {
    try {
      const [data, rep] = await Promise.all([
        getMonthEntries(currentMonth),
        getReportForMonth(currentMonth),
      ]);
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
      showToast('PDF downloaded', 'success');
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
      showToast('Excel file downloaded', 'success');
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
      showToast('Marked as sent', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error updating status', 'error');
    }
  };

  const hasNotes = entries.some((e) => !!e.notes);
  const exportDisabled = loading || generating || entries.length === 0 || !!openShift;
  const monthDate = parseISO(`${currentMonth}-01`);

  const th = 'py-2.5 px-3 font-medium text-ink-3 text-[11px] whitespace-nowrap';
  const td = 'py-3 px-3 whitespace-nowrap';

  return (
    <div className="page">
      <div className="space-y-2">
        <MonthPicker currentMonth={currentMonth} onChange={(m) => setCurrentMonth(m)} />

        {/* Status line */}
        <div className="flex items-center gap-2 flex-wrap text-sm">
          {reportRecord ? (
            <span className="inline-flex items-center gap-1.5 text-ink-2">
              <Icon name="check" size={16} className="text-positive" strokeWidth={2} />
              Sent on <span className="num">{formatIST(reportRecord.sent_at, 'd MMM yyyy')}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 text-ink-3">
              <span className="w-1.5 h-1.5 rounded-full bg-ink-3" aria-hidden="true" />
              Not sent yet
            </span>
          )}
          {isChangedSinceSent && <span className="tag bg-warn-soft text-warn">Changed since sent</span>}
        </div>
      </div>

      {/* Open Shift Blocker */}
      {openShift && (
        <div role="alert" className="flex items-start gap-3 p-4 rounded-2xl bg-danger-soft text-danger">
          <Icon name="alert" size={20} className="mt-0.5" />
          <div className="text-sm">
            <p className="font-medium">A shift is still open</p>
            <p className="mt-0.5 opacity-90">
              Clock out the shift on {formatIST(openShift.work_date, 'd MMM')} before creating the report.
            </p>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="space-y-3">
        <button type="button" onClick={handleSharePdf} disabled={exportDisabled} className="btn-primary btn-lg w-full">
          <Icon name="share" size={20} />
          {generating ? 'Preparing…' : 'Share PDF'}
        </button>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={handleDownloadPdf} disabled={exportDisabled} className="btn-secondary">
            <Icon name="download" size={18} />
            PDF
          </button>
          <button type="button" onClick={handleDownloadExcel} disabled={exportDisabled} className="btn-secondary">
            <Icon name="download" size={18} />
            Excel
          </button>
        </div>
        <button
          type="button"
          onClick={handleMarkAsSent}
          disabled={loading || entries.length === 0 || !!openShift}
          className="btn-outline w-full"
        >
          <Icon name="check" size={18} />
          {reportRecord ? 'Mark as sent again' : 'Mark as sent'}
        </button>
      </div>

      {/* Earnings toggle */}
      <div className="card flex items-center justify-between gap-4 px-4 py-3.5">
        <div>
          <p className="text-[15px] text-ink">Show earnings</p>
          <p className="text-xs text-ink-3 mt-0.5">Include rate and amount columns</p>
        </div>
        <Switch checked={showEarnings} onChange={setShowEarnings} label="Show earnings on report" />
      </div>

      {/* Preview */}
      {loading ? (
        <LoadingSpinner message="Preparing preview" />
      ) : entries.length === 0 ? (
        <div className="card px-6 py-14 text-center">
          <Icon name="report" size={28} className="mx-auto text-ink-3" />
          <p className="text-[15px] text-ink mt-3">Nothing to report</p>
          <p className="text-sm text-ink-3 mt-1">No entries in {format(monthDate, 'MMMM yyyy')}.</p>
        </div>
      ) : (
        <section aria-label="Report preview">
          <h2 className="section-title">Preview · {entries.length} rows</h2>
          <div className="card overflow-hidden">
            {/* Document header */}
            <div className="px-5 pt-5 pb-4 border-b border-line">
              <p className="font-display text-2xl text-ink leading-tight">Work Report</p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
                <dt className="text-ink-3">Name</dt>
                <dd className="text-ink">{settings.full_name}</dd>
                {settings.employer_name && (
                  <>
                    <dt className="text-ink-3">Employer</dt>
                    <dd className="text-ink">{settings.employer_name}</dd>
                  </>
                )}
                <dt className="text-ink-3">Period</dt>
                <dd className="text-ink">{format(monthDate, 'MMMM yyyy')}</dd>
              </dl>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-line">
                    <th className={th}>Date</th>
                    <th className={th}>Day</th>
                    <th className={th}>Type</th>
                    <th className={th}>In</th>
                    <th className={th}>Out</th>
                    <th className={th}>Break</th>
                    <th className={`${th} text-right`}>Hours</th>
                    {showEarnings && (
                      <>
                        <th className={`${th} text-right`}>Rate</th>
                        <th className={`${th} text-right`}>Amount</th>
                      </>
                    )}
                    {hasNotes && <th className={th}>Notes</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sortedEntries.map((entry) => {
                    const isShift = entry.type === 'shift';
                    const isOvernight =
                      isShift && entry.in_time && entry.out_time
                        ? checkIsOvernight(entry.in_time, entry.out_time)
                        : false;

                    return (
                      <tr key={entry.id} className={!isShift ? 'bg-event-soft/40' : ''}>
                        <td className={`${td} num text-ink`}>{formatIST(entry.work_date, 'dd MMM yyyy')}</td>
                        <td className={`${td} text-ink-3`}>{formatIST(entry.work_date, 'EEE')}</td>
                        <td className={`${td} text-ink`}>
                          {isShift ? (
                            'Shift'
                          ) : (
                            <span className="inline-flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-event" aria-hidden="true" />
                              Event: {entry.event?.name || entry.notes || 'Event'}
                            </span>
                          )}
                        </td>
                        <td className={`${td} num text-ink-2`}>{isShift ? formatTimeDisplay(entry.in_time) : '—'}</td>
                        <td className={`${td} num text-ink-2`}>
                          {isShift ? formatTimeDisplay(entry.out_time, isOvernight) : '—'}
                        </td>
                        <td className={`${td} num text-ink-3`}>
                          {isShift && entry.break_minutes > 0 ? `${entry.break_minutes}m` : '—'}
                        </td>
                        <td className={`${td} num text-right text-ink`}>{formatHoursDecimal(entry.hours)}</td>
                        {showEarnings && (
                          <>
                            <td className={`${td} num text-right text-ink-3`}>
                              {entry.rate != null ? `₹${entry.rate}` : '—'}
                            </td>
                            <td className={`${td} num text-right text-ink`}>{formatCurrency(entry.amount)}</td>
                          </>
                        )}
                        {hasNotes && <td className={`${td} text-ink-3 max-w-[160px] truncate`}>{entry.notes || ''}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Summary */}
            <div className="px-5 py-4 border-t border-line bg-sunken/40">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-3">Days worked</dt>
                  <dd className="num text-ink">{daysWorkedCount}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-3">Shift hours</dt>
                  <dd className="num text-ink">{formatHoursDecimal(shiftHours)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-3">Event hours</dt>
                  <dd className="num text-ink">{formatHoursDecimal(eventHours)}</dd>
                </div>
                <div className="flex justify-between pt-2 border-t border-line">
                  <dt className="text-ink font-medium">Total hours</dt>
                  <dd className="num text-ink font-medium">{formatHoursDecimal(totalHours)}</dd>
                </div>
                {showEarnings && (
                  <div className="flex justify-between items-baseline">
                    <dt className="text-ink font-medium">Total amount</dt>
                    <dd className="num text-ink text-lg font-medium">{formatCurrency(totalAmount)}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
