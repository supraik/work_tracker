import { describe, it, expect } from 'vitest';
import { elapsedSecondsIST, formatClock } from '../lib/time';
import { isProfileComplete } from '../lib/profile';

// Helper: build a UTC Date for a given IST wall-clock time (IST = UTC+05:30)
const ist = (date: string, time: string) => new Date(`${date}T${time}+05:30`);

describe('live shift timer (elapsedSecondsIST)', () => {
  it('counts seconds within the same day', () => {
    expect(elapsedSecondsIST('2026-11-29', '09:30', ist('2026-11-29', '12:44:07'))).toBe(3 * 3600 + 14 * 60 + 7);
  });

  it('handles a shift that crossed midnight', () => {
    // 21:00 yesterday → 02:00 today = 5h
    expect(elapsedSecondsIST('2026-11-28', '21:00', ist('2026-11-29', '02:00:00'))).toBe(5 * 3600);
  });

  it('handles a shift left open for multiple days', () => {
    expect(elapsedSecondsIST('2026-11-27', '09:00', ist('2026-11-29', '09:00:00'))).toBe(48 * 3600);
  });

  it('uses IST, not the device time zone', () => {
    // 2026-11-29 00:30 IST is still 2026-11-28 in UTC; the shift started 23:30 IST on the 28th
    const now = new Date('2026-11-28T19:00:00Z'); // = 00:30 IST on the 29th
    expect(elapsedSecondsIST('2026-11-28', '23:30', now)).toBe(3600);
  });

  it('never returns a negative value', () => {
    expect(elapsedSecondsIST('2026-11-29', '10:00', ist('2026-11-29', '10:00:00'))).toBe(0);
  });
});

describe('formatClock', () => {
  it('formats H:MM:SS', () => {
    expect(formatClock(0)).toBe('0:00:00');
    expect(formatClock(3 * 3600 + 14 * 60 + 7)).toBe('3:14:07');
    expect(formatClock(49 * 3600 + 5)).toBe('49:00:05');
  });
});

describe('first-login setup gate (isProfileComplete)', () => {
  it('requires both a name and a positive rate', () => {
    expect(isProfileComplete(null)).toBe(false);
    expect(isProfileComplete({ full_name: '', hourly_rate: 500 })).toBe(false);
    expect(isProfileComplete({ full_name: '   ', hourly_rate: 500 })).toBe(false);
    expect(isProfileComplete({ full_name: 'Priya', hourly_rate: 0 })).toBe(false);
    expect(isProfileComplete({ full_name: 'Priya', hourly_rate: 500 })).toBe(true);
  });
});
