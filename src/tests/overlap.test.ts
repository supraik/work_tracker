import { describe, it, expect } from 'vitest';
import { isShiftTimeOverlapping } from '../lib/calc';

describe('Shift Overlap Detection (overlap.test.ts)', () => {
  it('detects no overlap for sequential shifts on the same day', () => {
    // Morning shift 09:00 - 13:00 and Evening shift 17:00 - 21:00
    expect(isShiftTimeOverlapping('09:00', '13:00', '17:00', '21:00')).toBe(false);
    expect(isShiftTimeOverlapping('17:00', '21:00', '09:00', '13:00')).toBe(false);
  });

  it('detects no overlap when one shift ends exactly when the next starts (back-to-back)', () => {
    // 09:00 - 13:00 and 13:00 - 17:00
    expect(isShiftTimeOverlapping('09:00', '13:00', '13:00', '17:00')).toBe(false);
  });

  it('detects overlap when one shift starts before another finishes', () => {
    // 09:00 - 14:00 and 12:00 - 17:00
    expect(isShiftTimeOverlapping('09:00', '14:00', '12:00', '17:00')).toBe(true);
    expect(isShiftTimeOverlapping('12:00', '17:00', '09:00', '14:00')).toBe(true);
  });

  it('detects overlap when one shift is completely inside another', () => {
    // 08:00 - 18:00 and 10:00 - 12:00
    expect(isShiftTimeOverlapping('08:00', '18:00', '10:00', '12:00')).toBe(true);
  });

  it('detects overlap involving overnight shifts on the same work date', () => {
    // Both shifts started on the same date:
    // Shift A: 21:00 to 02:00 (ends 2 AM next day)
    // Shift B: 23:00 to 03:00 (starts 11 PM on the same date)
    expect(isShiftTimeOverlapping('21:00', '02:00', '23:00', '03:00')).toBe(true);

    // Shift C: 22:00 to 23:30 (inside Shift A's pre-midnight span)
    expect(isShiftTimeOverlapping('21:00', '02:00', '22:00', '23:30')).toBe(true);
  });

  it('detects no overlap when another shift on the same work date is in the morning', () => {
    // Morning shift 09:00 to 13:00 on the same date as night shift 21:00 to 02:00
    expect(isShiftTimeOverlapping('09:00', '13:00', '21:00', '02:00')).toBe(false);
    expect(isShiftTimeOverlapping('21:00', '02:00', '09:00', '13:00')).toBe(false);
  });
});
