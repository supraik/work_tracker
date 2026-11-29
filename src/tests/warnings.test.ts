import { describe, it, expect, afterEach } from 'vitest';
import {
  datesInRange,
  removedDays,
  monthsOf,
  sentReportsForDates,
  sentMonthWarning,
  formatDayList,
} from '../lib/warnings';
import { formatIST } from '../lib/time';
import type { ReportItem } from '../lib/types';

const report = (month: string, sent_at: string, total_hours = 100): ReportItem => ({
  id: month,
  user_id: 'u',
  month,
  total_hours,
  total_amount: total_hours * 500,
  sent_at,
});

describe('datesInRange', () => {
  it('is inclusive and crosses month boundaries', () => {
    expect(datesInRange('2026-10-30', '2026-11-02')).toEqual(['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02']);
  });
  it('handles a single day and an empty (reversed) range', () => {
    expect(datesInRange('2026-11-05', '2026-11-05')).toEqual(['2026-11-05']);
    expect(datesInRange('2026-11-06', '2026-11-05')).toEqual([]);
  });
  it('handles leap day', () => {
    expect(datesInRange('2028-02-28', '2028-03-01')).toEqual(['2028-02-28', '2028-02-29', '2028-03-01']);
  });
});

describe('removedDays (shortening an event)', () => {
  it('4-day event shortened to 2 days removes the last 2', () => {
    expect(removedDays('2026-11-10', '2026-11-13', '2026-11-10', '2026-11-11')).toEqual(['2026-11-12', '2026-11-13']);
  });
  it('detects days removed from the start', () => {
    expect(removedDays('2026-11-10', '2026-11-13', '2026-11-12', '2026-11-13')).toEqual(['2026-11-10', '2026-11-11']);
  });
  it('extending or shifting forward reports only days actually dropped', () => {
    expect(removedDays('2026-11-10', '2026-11-11', '2026-11-10', '2026-11-15')).toEqual([]);
    expect(removedDays('2026-11-10', '2026-11-11', '2026-11-11', '2026-11-12')).toEqual(['2026-11-10']);
  });
  it('moving an event entirely removes all original days', () => {
    expect(removedDays('2026-11-10', '2026-11-11', '2026-12-01', '2026-12-02')).toEqual(['2026-11-10', '2026-11-11']);
  });
});

describe('sent-month detection', () => {
  const reports = [report('2026-10-01', '2026-11-01T04:30:00Z'), report('2026-11-01', '2026-12-01T04:45:00Z')];

  it('maps dates to unique sorted month keys', () => {
    expect(monthsOf(['2026-11-30', '2026-10-02', '2026-11-01'])).toEqual(['2026-10-01', '2026-11-01']);
  });

  it('finds only the reports whose month contains a date', () => {
    expect(sentReportsForDates(['2026-11-15'], reports).map((r) => r.month)).toEqual(['2026-11-01']);
    expect(sentReportsForDates(['2026-12-01'], reports)).toEqual([]);
    // an entry moved from October into November touches both
    expect(sentReportsForDates(['2026-11-03', '2026-10-28'], reports).map((r) => r.month)).toEqual(['2026-10-01', '2026-11-01']);
  });

  it('builds the spec §4.6 message with the IST sent date', () => {
    expect(sentMonthWarning([reports[1]])).toBe(
      'You already sent the November 2026 report on 1 Dec. Changing this will make it differ from what you sent.',
    );
  });

  it('uses IST for the sent date (late-evening UTC is next day in India)', () => {
    // 30 Nov 20:00 UTC = 1 Dec 01:30 IST
    expect(sentMonthWarning([report('2026-11-01', '2026-11-30T20:00:00Z')])).toContain('on 1 Dec');
  });

  it('lists several months when an event spans them', () => {
    expect(sentMonthWarning(reports)).toBe(
      'You already sent the October 2026 and November 2026 reports. Changing this will make them differ from what you sent.',
    );
  });

  it('returns null when nothing was sent', () => {
    expect(sentMonthWarning([])).toBeNull();
  });
});

describe('formatDayList', () => {
  it('shows up to max dates then a count', () => {
    expect(formatDayList(['2026-11-12', '2026-11-13'])).toBe('12 Nov, 13 Nov');
    expect(formatDayList(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'])).toBe(
      '1 Nov, 2 Nov, 3 Nov, 4 Nov +2 more',
    );
  });
});

describe('formatIST with calendar dates on devices outside India', () => {
  const original = process.env.TZ;
  afterEach(() => {
    process.env.TZ = original;
  });

  for (const tz of ['Asia/Tokyo', 'Australia/Sydney', 'America/Los_Angeles', 'UTC']) {
    it(`keeps the calendar day in ${tz}`, () => {
      process.env.TZ = tz;
      expect(formatIST('2026-11-29', 'EEEE, d MMMM')).toBe('Sunday, 29 November');
      expect(formatIST('2026-11-01', 'MMMM yyyy')).toBe('November 2026');
    });
  }

  it('still converts real timestamps to IST', () => {
    process.env.TZ = 'America/New_York';
    expect(formatIST(new Date('2026-11-28T19:00:00Z'), 'yyyy-MM-dd HH:mm')).toBe('2026-11-29 00:30');
  });
});
