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
  // A bare calendar date ('YYYY-MM-DD') has no time zone: format it as-is.
  // Converting it would shift the day on devices east of IST (e.g. Japan, Australia).
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return format(parseISO(date), formatStr);
  }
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

/**
 * Seconds elapsed since a shift started at `inTime` (HH:mm[:ss]) on `workDate`
 * (YYYY-MM-DD, IST), measured at `now`. Handles midnight crossings and shifts
 * left open across several days. Never negative.
 */
export function elapsedSecondsIST(workDate: string, inTime: string, now: Date = new Date()): number {
  const [h, m, s = '0'] = inTime.split(':');
  const startSecs = parseInt(h, 10) * 3600 + parseInt(m, 10) * 60 + parseInt(s, 10);
  const [nh, nm, ns] = formatInTimeZone(now, TIMEZONE, 'HH:mm:ss').split(':').map((x) => parseInt(x, 10));
  const nowSecs = nh * 3600 + nm * 60 + ns;
  const days = Math.round(
    (Date.parse(`${todayIST(now)}T00:00:00Z`) - Date.parse(`${workDate}T00:00:00Z`)) / 86400000,
  );
  let diff = nowSecs - startSecs + days * 86400;
  if (diff < 0 && days === 0) diff += 86400; // device/IST clock skew around midnight
  return Math.max(0, diff);
}

/** Formats seconds as H:MM:SS for a running clock. */
export function formatClock(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
