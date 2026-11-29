import { formatInTimeZone, toZonedTime } from 'date-fns-tz';
import { parseISO, startOfMonth, endOfMonth, format } from 'date-fns';

export const TIMEZONE = 'Asia/Kolkata';

/**
 * Returns a Date object representing the current moment converted into Asia/Kolkata time.
 */
export function nowIST(date: Date = new Date()): Date {
  return toZonedTime(date, TIMEZONE);
}

/**
 * Returns the current date in IST formatted as YYYY-MM-DD.
 * Safe across all device timezones.
 */
export function todayIST(date: Date = new Date()): string {
  return formatInTimeZone(date, TIMEZONE, 'yyyy-MM-dd');
}

/**
 * Returns the current time in IST formatted as HH:mm.
 */
export function timeIST(date: Date = new Date()): string {
  return formatInTimeZone(date, TIMEZONE, 'HH:mm');
}

/**
 * Formats a Date or ISO date string in IST using a custom format string.
 */
export function formatIST(date: Date | string, formatStr: string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return formatInTimeZone(d, TIMEZONE, formatStr);
}

/**
 * Returns start date and end date strings (YYYY-MM-DD) for a given month in IST.
 * monthStr should be YYYY-MM (e.g. '2026-11') or YYYY-MM-01.
 */
export function getMonthBoundsIST(monthStr: string): { start: string; end: string; monthFirstDay: string } {
  // Normalize to YYYY-MM-01
  const firstDayStr = monthStr.length === 7 ? `${monthStr}-01` : monthStr.slice(0, 7) + '-01';
  const firstDay = parseISO(firstDayStr);
  const lastDay = endOfMonth(firstDay);
  return {
    start: format(startOfMonth(firstDay), 'yyyy-MM-dd'),
    end: format(lastDay, 'yyyy-MM-dd'),
    monthFirstDay: firstDayStr,
  };
}

/**
 * Formats a 24-hr time string (HH:mm or HH:mm:ss) for display.
 * If isNextDay is true, appends '(+1)'.
 * E.g. '09:30' -> '09:30', or '02:00' with isNextDay -> '02:00 (+1)'
 */
export function formatTimeDisplay(timeStr: string | null, isNextDay = false): string {
  if (!timeStr) return '—';
  const clean = timeStr.slice(0, 5);
  return isNextDay ? `${clean} (+1)` : clean;
}
