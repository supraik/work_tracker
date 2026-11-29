import { describe, it, expect } from 'vitest';
import { getMonthBoundsIST, formatTimeDisplay } from '../lib/time';
import { formatCurrency, formatAmountNumber, formatHoursHuman } from '../lib/format';

describe('Timezone & Date Utilities (time.test.ts)', () => {
  it('correctly calculates bounds for months with different days count', () => {
    // February in non-leap year (2025: 28 days)
    const feb2025 = getMonthBoundsIST('2025-02');
    expect(feb2025.start).toBe('2025-02-01');
    expect(feb2025.end).toBe('2025-02-28');
    expect(feb2025.monthFirstDay).toBe('2025-02-01');

    // February in leap year (2024: 29 days)
    const feb2024 = getMonthBoundsIST('2024-02');
    expect(feb2024.start).toBe('2024-02-01');
    expect(feb2024.end).toBe('2024-02-29');

    // 30-day month (November 2026)
    const nov2026 = getMonthBoundsIST('2026-11');
    expect(nov2026.start).toBe('2026-11-01');
    expect(nov2026.end).toBe('2026-11-30');

    // 31-day month (December 2026)
    const dec2026 = getMonthBoundsIST('2026-12');
    expect(dec2026.start).toBe('2026-12-01');
    expect(dec2026.end).toBe('2026-12-31');
  });

  it('normalizes full YYYY-MM-DD input string when getting month bounds', () => {
    const bounds = getMonthBoundsIST('2026-11-15');
    expect(bounds.start).toBe('2026-11-01');
    expect(bounds.end).toBe('2026-11-30');
    expect(bounds.monthFirstDay).toBe('2026-11-01');
  });

  it('formats time display with overnight next-day indicator', () => {
    expect(formatTimeDisplay('03:30', true)).toBe('03:30 (+1)');
    expect(formatTimeDisplay('18:00', false)).toBe('18:00');
    expect(formatTimeDisplay(null)).toBe('—');
  });
});

describe('Formatting Edge Cases (format.test.ts)', () => {
  it('formats Indian currency en-IN grouping (Lakhs and Crores)', () => {
    // ₹15,00,000.00
    const formatted = formatCurrency(1500000);
    expect(formatted).toContain('₹');
    expect(formatted).toContain('15,00,000.00');

    // Zero & null handling
    expect(formatCurrency(0)).toBe('₹0.00');
    expect(formatCurrency(null)).toBe('₹0.00');
    expect(formatCurrency(undefined)).toBe('₹0.00');
    expect(formatCurrency(NaN)).toBe('₹0.00');
  });

  it('formats plain amount number without symbol', () => {
    expect(formatAmountNumber(50000)).toBe('50,000.00');
    expect(formatAmountNumber(null)).toBe('0.00');
  });

  it('formats human hours edge cases', () => {
    expect(formatHoursHuman(0)).toBe('0m');
    expect(formatHoursHuman(null)).toBe('0m');
    expect(formatHoursHuman(1)).toBe('1h');
    expect(formatHoursHuman(2.5)).toBe('2h 30m');
    expect(formatHoursHuman(0.25)).toBe('15m');
  });
});
