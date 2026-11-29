export type RoundingMinutes = 0 | 5 | 10 | 15 | 30;

export interface Settings {
  user_id: string;
  full_name: string;
  employer_name: string;
  hourly_rate: number;
  currency: string;
  rounding_minutes: RoundingMinutes;
  default_break_minutes: number;
  show_earnings_on_report: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface EventItem {
  id: string;
  user_id: string;
  name: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  hours_per_day: number;
  rate: number | null;
  notes: string | null;
  created_at?: string;
  updated_at?: string;
}

export type EntryType = 'shift' | 'event';

export interface Entry {
  id: string;
  user_id: string;
  work_date: string; // YYYY-MM-DD (IST)
  type: EntryType;
  in_time: string | null; // HH:mm:ss or HH:mm
  out_time: string | null; // HH:mm:ss or HH:mm
  break_minutes: number;
  hours: number | null;
  rate: number | null;
  amount: number | null;
  event_id: string | null;
  event?: EventItem | null; // joined
  is_override: boolean;
  notes: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ReportItem {
  id: string;
  user_id: string;
  month: string; // YYYY-MM-01
  total_hours: number;
  total_amount: number;
  sent_at: string;
}

export interface MonthlySummary {
  user_id: string;
  month: string;
  days_worked: number;
  total_hours: number;
  total_amount: number;
}
