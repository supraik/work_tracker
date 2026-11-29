import type { RoundingMinutes } from './types';

export interface ShiftCalcResult {
  minutes: number;
  hours: number;
  isOvernight: boolean;
  amount: number;
}

/**
 * Parses time string HH:mm or HH:mm:ss to total minutes from midnight (0..1439).
 */
export function timeToMinutes(timeStr: string): number {
  const parts = timeStr.trim().split(':');
  if (parts.length < 2) {
    throw new Error('Invalid time format. Expected HH:mm');
  }
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error('Invalid time values');
  }
  return hours * 60 + minutes;
}

/**
 * Calculates shift duration in hours and amount, strictly mirroring DB trigger `compute_entry`.
 */
export function calculateShiftHours(
  inTime: string,
  outTime: string,
  breakMinutes = 0,
  roundingMinutes: RoundingMinutes = 0,
  rate = 0
): ShiftCalcResult {
  const inMins = timeToMinutes(inTime);
  const outMins = timeToMinutes(outTime);

  let rawDiff = outMins - inMins;

  if (rawDiff === 0) {
    throw new Error('In time and out time cannot be the same');
  }

  const isOvernight = rawDiff < 0;
  if (isOvernight) {
    rawDiff += 1440;
  }

  const afterBreak = rawDiff - breakMinutes;
  if (afterBreak <= 0) {
    throw new Error('Break is longer than the shift');
  }

  let finalMinutes = afterBreak;
  if (roundingMinutes && roundingMinutes > 0) {
    finalMinutes = Math.round(finalMinutes / roundingMinutes) * roundingMinutes;
  }

  // round to 2 decimals
  const hours = Math.round((finalMinutes / 60.0) * 100) / 100;
  const amount = Math.round(hours * rate * 100) / 100;

  return {
    minutes: finalMinutes,
    hours,
    isOvernight,
    amount,
  };
}

/**
 * Checks whether outTime is before inTime (meaning it crosses midnight).
 */
export function checkIsOvernight(inTime: string, outTime: string): boolean {
  if (!inTime || !outTime) return false;
  try {
    const inM = timeToMinutes(inTime);
    const outM = timeToMinutes(outTime);
    return outM < inM;
  } catch {
    return false;
  }
}

/**
 * Checks whether two shifts overlap in time, including overnight shifts.
 */
export function isShiftTimeOverlapping(
  inA: string,
  outA: string,
  inB: string,
  outB: string
): boolean {
  const startA = timeToMinutes(inA);
  let endA = timeToMinutes(outA);
  if (endA < startA) endA += 1440;

  const startB = timeToMinutes(inB);
  let endB = timeToMinutes(outB);
  if (endB < startB) endB += 1440;

  return Math.max(startA, startB) < Math.min(endA, endB);
}

/**
 * Calculates earnings for given hours and rate.
 */
export function calculateAmount(hours: number, rate: number): number {
  return Math.round(hours * rate * 100) / 100;
}
