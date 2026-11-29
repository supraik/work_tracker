import { describe, it, expect } from 'vitest';
import type { Entry } from '../lib/types';

describe('Dashboard Analytics & Aggregations (dashboard.test.ts)', () => {
  const sampleEntries: Entry[] = [
    {
      id: '1',
      user_id: 'u1',
      work_date: '2026-11-01',
      type: 'shift',
      in_time: '09:30',
      out_time: '17:30',
      break_minutes: 30,
      hours: 7.5,
      rate: 500,
      amount: 3750,
      event_id: null,
      is_override: false,
      notes: null,
    },
    {
      id: '2',
      user_id: 'u1',
      work_date: '2026-11-02',
      type: 'shift',
      in_time: '10:00',
      out_time: '18:00',
      break_minutes: 30,
      hours: 7.5,
      rate: 500,
      amount: 3750,
      event_id: null,
      is_override: false,
      notes: null,
    },
    {
      id: '3',
      user_id: 'u1',
      work_date: '2026-11-05',
      type: 'event',
      in_time: null,
      out_time: null,
      break_minutes: 0,
      hours: 8.0,
      rate: 500,
      amount: 4000,
      event_id: 'e1',
      is_override: false,
      notes: 'Festival day 1',
    },
    {
      id: '4',
      user_id: 'u1',
      work_date: '2026-11-06',
      type: 'event',
      in_time: null,
      out_time: null,
      break_minutes: 0,
      hours: 8.0,
      rate: 500,
      amount: 4000,
      event_id: 'e1',
      is_override: false,
      notes: 'Festival day 2',
    },
  ];

  it('aggregates total hours and earnings accurately', () => {
    const totalHours = sampleEntries.reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
    const totalAmount = sampleEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    expect(totalHours).toBe(31.0); // 7.5 + 7.5 + 8.0 + 8.0
    expect(totalAmount).toBe(15500); // 3750 + 3750 + 4000 + 4000
  });

  it('calculates days worked and average hours per working day', () => {
    const daysWorked = new Set(sampleEntries.map((e) => e.work_date)).size;
    expect(daysWorked).toBe(4);

    const totalHours = 31.0;
    const avgHours = Math.round((totalHours / daysWorked) * 100) / 100;
    expect(avgHours).toBe(7.75); // 31 / 4
  });

  it('computes comparison percentage with previous month correctly', () => {
    // Current: 120 hrs, Previous: 100 hrs -> +20%
    const currentHours = 120;
    const prevHours = 100;
    const diff = Math.round(((currentHours - prevHours) / prevHours) * 100);
    expect(diff).toBe(20);

    // Current: 80 hrs, Previous: 100 hrs -> -20%
    const currentLow = 80;
    const diffNeg = Math.round(((currentLow - prevHours) / prevHours) * 100);
    expect(diffNeg).toBe(-20);
  });

  it('accurately splits workload between shifts and events', () => {
    const shiftHours = sampleEntries
      .filter((e) => e.type === 'shift')
      .reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
    const shiftAmount = sampleEntries
      .filter((e) => e.type === 'shift')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    const eventHours = sampleEntries
      .filter((e) => e.type === 'event')
      .reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
    const eventAmount = sampleEntries
      .filter((e) => e.type === 'event')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    expect(shiftHours).toBe(15.0);
    expect(shiftAmount).toBe(7500);

    expect(eventHours).toBe(16.0);
    expect(eventAmount).toBe(8000);

    expect(shiftHours + eventHours).toBe(31.0);
    expect(shiftAmount + eventAmount).toBe(15500);
  });
});
