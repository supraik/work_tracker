/**
 * Currency formatter for Indian Rupee (INR) with en-IN numbering convention.
 * Example: 123456.7 -> "₹1,23,456.70"
 */
const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(amount: number | null | undefined): string {
  if (amount == null || isNaN(amount)) return '₹0.00';
  return inrFormatter.format(amount);
}

/**
 * Currency formatter without the ₹ symbol, formatted en-IN.
 * Useful for Excel or plain number display.
 */
export function formatAmountNumber(amount: number | null | undefined): string {
  if (amount == null || isNaN(amount)) return '0.00';
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formats hours as decimal string with 2 decimal places.
 * Example: 7.75 -> "7.75"
 */
export function formatHoursDecimal(hours: number | null | undefined): string {
  if (hours == null || isNaN(hours)) return '0.00';
  return Number(hours).toFixed(2);
}

/**
 * Formats hours into human friendly "Xh Ym" notation.
 * Example: 7.75 -> "7h 45m"
 */
export function formatHoursHuman(hours: number | null | undefined): string {
  if (hours == null || isNaN(hours)) return '0m';
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Converts 24-hr time string "HH:mm" to 12-hr time string "hh:mm a".
 * Example: "17:45" -> "05:45 PM"
 */
export function formatTime12h(timeStr: string | null): string {
  if (!timeStr) return '—';
  const [hStr, mStr] = timeStr.split(':');
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m)) return timeStr;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  h = h ? h : 12; // 0 becomes 12
  const mm = m < 10 ? `0${m}` : `${m}`;
  const hh = h < 10 ? `0${h}` : `${h}`;
  return `${hh}:${mm} ${ampm}`;
}
