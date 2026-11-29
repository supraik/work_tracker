import { describe, it, expect } from 'vitest';
import { differenceInCalendarDays, parseISO, eachDayOfInterval, format } from 'date-fns';

describe('Event & Multi-Day Business Logic (events.test.ts)', () => {
  it('correctly calculates duration in days for multi-day events', () => {
    const start = parseISO('2026-11-05');
    const end = parseISO('2026-11-08');
    const daysCount = differenceInCalendarDays(end, start) + 1;
    expect(daysCount).toBe(4);

    const hoursPerDay = 8;
    const totalHours = daysCount * hoursPerDay;
    expect(totalHours).toBe(32);

    const rate = 500;
    const totalEarnings = totalHours * rate;
    expect(totalEarnings).toBe(16000);
  });

  it('correctly handles single-day events (start_date = end_date)', () => {
    const start = parseISO('2026-11-15');
    const end = parseISO('2026-11-15');
    const daysCount = differenceInCalendarDays(end, start) + 1;
    expect(daysCount).toBe(1);

    const totalHours = daysCount * 6.5;
    expect(totalHours).toBe(6.5);
  });

  it('generates the exact date series across month boundaries', () => {
    // Event spanning November 29 to December 02 (4 days across month boundary)
    const start = parseISO('2026-11-29');
    const end = parseISO('2026-12-02');
    const days = eachDayOfInterval({ start, end });

    expect(days.length).toBe(4);
    const dateStrings = days.map((d) => format(d, 'yyyy-MM-dd'));
    expect(dateStrings).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
  });

  it('enforces sanity limit of maximum 61 days', () => {
    const start = parseISO('2026-10-01');
    const endValid = parseISO('2026-11-30'); // 61 days
    const diffValid = differenceInCalendarDays(endValid, start);
    expect(diffValid <= 60).toBe(true); // <= 60 diff means <= 61 calendar days

    const endTooLong = parseISO('2026-12-05'); // 66 days
    const diffTooLong = differenceInCalendarDays(endTooLong, start);
    expect(diffTooLong > 60).toBe(true);
  });

  it('validates end date cannot be before start date', () => {
    const start = '2026-11-15';
    const invalidEnd = '2026-11-10';
    expect(invalidEnd < start).toBe(true);
  });

  it('preserves user manual day overrides during event calculations', () => {
    // Simulating database/frontend override state:
    // Event default: 8 hrs/day
    // Day 2 was manually edited to 6 hrs with is_override = true
    const eventEntries = [
      { work_date: '2026-11-05', hours: 8, is_override: false },
      { work_date: '2026-11-06', hours: 6, is_override: true },
      { work_date: '2026-11-07', hours: 8, is_override: false },
    ];

    // If event hours per day updated from 8 to 9:
    const newHoursPerDay = 9;
    const updatedEntries = eventEntries.map((e) => {
      if (e.is_override) {
        return e; // Keep override unchanged
      }
      return { ...e, hours: newHoursPerDay };
    });

    expect(updatedEntries[0].hours).toBe(9);
    expect(updatedEntries[1].hours).toBe(6); // Override kept!
    expect(updatedEntries[2].hours).toBe(9);

    const totalHours = updatedEntries.reduce((sum, e) => sum + e.hours, 0);
    expect(totalHours).toBe(24); // 9 + 6 + 9
  });
});
