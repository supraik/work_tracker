import { format, parseISO } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import type { ReportItem } from './types';
import { TIMEZONE } from './time';

/** 'YYYY-MM-DD' → 'YYYY-MM-01' (the `reports.month` key). */
export function monthFirstDay(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** Unique, sorted month keys ('YYYY-MM-01') covering the given dates. */
export function monthsOf(dates: string[]): string[] {
  return [...new Set(dates.map(monthFirstDay))].sort();
}

/** Every calendar date from start to end inclusive ('YYYY-MM-DD'). Empty if end < start. */
export function datesInRange(start: string, end: string): string[] {
  const out: string[] = [];
  // Use UTC arithmetic so device time zone / DST can never skip or repeat a day.
  const last = Date.parse(`${end}T00:00:00Z`);
  for (let t = Date.parse(`${start}T00:00:00Z`); t <= last; t += 86400000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

/** Days that exist in the old event range but not in the new one (they will be deleted). */
export function removedDays(oldStart: string, oldEnd: string, newStart: string, newEnd: string): string[] {
  return datesInRange(oldStart, oldEnd).filter((d) => d < newStart || d > newEnd);
}

/** Sent reports whose month contains any of the given dates, sorted by month. */
export function sentReportsForDates(dates: string[], reports: ReportItem[]): ReportItem[] {
  const months = new Set(monthsOf(dates));
  return reports.filter((r) => months.has(r.month.slice(0, 10))).sort((a, b) => a.month.localeCompare(b.month));
}

const monthLabel = (month: string) => format(parseISO(month.slice(0, 10)), 'MMMM yyyy');
const sentLabel = (sentAt: string) => formatInTimeZone(new Date(sentAt), TIMEZONE, 'd MMM');

/**
 * Spec §4.6 warning text for changing data in month(s) already reported, or null if none.
 * e.g. "You already sent the November 2026 report on 1 Dec. Changing this will make it differ from what you sent."
 */
export function sentMonthWarning(reports: ReportItem[]): string | null {
  if (reports.length === 0) return null;
  if (reports.length === 1) {
    const r = reports[0];
    return `You already sent the ${monthLabel(r.month)} report on ${sentLabel(r.sent_at)}. Changing this will make it differ from what you sent.`;
  }
  const names = reports.map((r) => monthLabel(r.month));
  const list = `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `You already sent the ${list} reports. Changing this will make them differ from what you sent.`;
}

/** "12 Nov, 13 Nov" — shows up to `max` dates then "+N more". */
export function formatDayList(dates: string[], max = 4): string {
  const shown = dates.slice(0, max).map((d) => format(parseISO(d), 'd MMM'));
  const extra = dates.length - shown.length;
  return extra > 0 ? `${shown.join(', ')} +${extra} more` : shown.join(', ');
}
