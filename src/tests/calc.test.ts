import { describe, it, expect } from 'vitest';
import { calculateShiftHours, calculateAmount, checkIsOvernight } from '../lib/calc';
import { formatCurrency, formatHoursDecimal, formatHoursHuman, formatTime12h } from '../lib/format';
import { todayIST, timeIST, formatTimeDisplay } from '../lib/time';

describe('Shift calculations (calc.ts)', () => {
  it('calculates a normal shift correctly', () => {
    // 09:30 to 17:45 = 8h 15m (495m) - 30m break = 465m = 7.75 hours
    const result = calculateShiftHours('09:30', '17:45', 30, 0, 500);
    expect(result.minutes).toBe(465);
    expect(result.hours).toBe(7.75);
    expect(result.isOvernight).toBe(false);
    expect(result.amount).toBe(3875);
  });

  it('calculates an overnight shift correctly', () => {
    // 21:00 to 02:00 = 5 hours = 300 minutes, 0 break
    const result = calculateShiftHours('21:00', '02:00', 0, 0, 400);
    expect(result.minutes).toBe(300);
    expect(result.hours).toBe(5.0);
    expect(result.isOvernight).toBe(true);
    expect(result.amount).toBe(2000);
  });

  it('subtracts break time correctly', () => {
    // 10:00 to 18:00 (480 mins) with 60 min break = 420 mins = 7.00 hours
    const result = calculateShiftHours('10:00', '18:00', 60, 0);
    expect(result.minutes).toBe(420);
    expect(result.hours).toBe(7.0);
  });

  it('rejects when in_time and out_time are equal', () => {
    expect(() => calculateShiftHours('10:00', '10:00', 0)).toThrow(
      'In time and out time cannot be the same'
    );
  });

  it('rejects when break is longer than or equal to the shift', () => {
    // 10:00 to 11:00 (60 mins) with 60 min break -> throws
    expect(() => calculateShiftHours('10:00', '11:00', 60)).toThrow(
      'Break is longer than the shift'
    );

    // 10:00 to 11:00 (60 mins) with 90 min break -> throws
    expect(() => calculateShiftHours('10:00', '11:00', 90)).toThrow(
      'Break is longer than the shift'
    );
  });

  describe('Rounding options (0, 5, 10, 15, 30 mins)', () => {
    it('rounds to 5 minutes', () => {
      // 472 mins -> 470 mins = 7.83 hrs
      const r1 = calculateShiftHours('09:00', '16:52', 0, 5);
      expect(r1.minutes).toBe(470);
      expect(r1.hours).toBe(7.83);

      // 473 mins -> 475 mins = 7.92 hrs
      const r2 = calculateShiftHours('09:00', '16:53', 0, 5);
      expect(r2.minutes).toBe(475);
      expect(r2.hours).toBe(7.92);
    });

    it('rounds to 10 minutes', () => {
      // 474 mins -> 470 mins
      const r1 = calculateShiftHours('09:00', '16:54', 0, 10);
      expect(r1.minutes).toBe(470);

      // 475 mins -> 480 mins
      const r2 = calculateShiftHours('09:00', '16:55', 0, 10);
      expect(r2.minutes).toBe(480);
    });

    it('rounds to 15 minutes as in spec example (7h 52m -> 7h 45m; 7h 53m -> 8h 00m)', () => {
      // 7h 52m = 472 minutes -> rounds to 465 mins (7.75 hrs)
      const r1 = calculateShiftHours('09:00', '16:52', 0, 15);
      expect(r1.minutes).toBe(465);
      expect(r1.hours).toBe(7.75);

      // 7h 53m = 473 minutes -> rounds to 480 mins (8.00 hrs)
      const r2 = calculateShiftHours('09:00', '16:53', 0, 15);
      expect(r2.minutes).toBe(480);
      expect(r2.hours).toBe(8.0);
    });

    it('rounds to 30 minutes', () => {
      // 7h 14m = 434 mins -> 420 mins = 7.00 hrs
      const r1 = calculateShiftHours('09:00', '16:14', 0, 30);
      expect(r1.minutes).toBe(420);
      expect(r1.hours).toBe(7.0);

      // 7h 15m = 435 mins -> 450 mins = 7.50 hrs
      const r2 = calculateShiftHours('09:00', '16:15', 0, 30);
      expect(r2.minutes).toBe(450);
      expect(r2.hours).toBe(7.5);
    });
  });

  it('checks overnight helper accurately', () => {
    expect(checkIsOvernight('21:00', '02:00')).toBe(true);
    expect(checkIsOvernight('09:00', '17:00')).toBe(false);
  });

  it('calculates amount correctly', () => {
    expect(calculateAmount(7.75, 500)).toBe(3875);
    expect(calculateAmount(8.33, 450.5)).toBe(3752.67);
  });
});

describe('Formatting utilities (format.ts)', () => {
  it('formats currency in en-IN format with ₹', () => {
    const formatted = formatCurrency(123456.7);
    // en-IN format produces ₹1,23,456.70
    expect(formatted).toContain('₹');
    expect(formatted).toContain('1,23,456.70');
  });

  it('formats hours in decimal and human notation', () => {
    expect(formatHoursDecimal(7.75)).toBe('7.75');
    expect(formatHoursHuman(7.75)).toBe('7h 45m');
    expect(formatHoursHuman(8)).toBe('8h');
    expect(formatHoursHuman(0.5)).toBe('30m');
  });

  it('formats 12h time correctly', () => {
    expect(formatTime12h('09:30')).toBe('09:30 AM');
    expect(formatTime12h('17:45')).toBe('05:45 PM');
    expect(formatTime12h('00:15')).toBe('12:15 AM');
    expect(formatTime12h('12:00')).toBe('12:00 PM');
  });
});

describe('IST Time calculations (time.ts)', () => {
  it('correctly calculates IST today when device/UTC time is in a different date', () => {
    // 2026-11-28 20:00:00 UTC is 2026-11-29 01:30:00 IST (+5:30)
    const utcDate = new Date('2026-11-28T20:00:00Z');
    expect(todayIST(utcDate)).toBe('2026-11-29');
    expect(timeIST(utcDate)).toBe('01:30');

    // 2026-11-29 19:00:00 UTC is 2026-11-30 00:30:00 IST (+5:30)
    const nextUtcDate = new Date('2026-11-29T19:00:00Z');
    expect(todayIST(nextUtcDate)).toBe('2026-11-30');
    expect(timeIST(nextUtcDate)).toBe('00:30');
  });

  it('formats overnight time display with (+1)', () => {
    expect(formatTimeDisplay('02:00', true)).toBe('02:00 (+1)');
    expect(formatTimeDisplay('17:45', false)).toBe('17:45');
    expect(formatTimeDisplay(null)).toBe('—');
  });
});
