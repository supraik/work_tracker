-- =========================================================
-- Work Hours & Earnings Tracker - Test Seed Data
-- Run this in Supabase SQL Editor after logging in as your user.
-- Make sure to replace YOUR_USER_UUID with your actual auth.users id.
-- Or run: do $$ declare v_uid uuid := auth.uid(); ...
-- =========================================================

do $$
declare
  v_uid uuid := auth.uid();
  v_event1 uuid;
  v_event2 uuid;
begin
  if v_uid is null then
    -- Fallback: take the first user if run by admin
    select id into v_uid from auth.users limit 1;
  end if;

  if v_uid is null then
    raise notice 'No user found in auth.users. Please sign up or invite a user first.';
    return;
  end if;

  -- 1. Setup Settings
  update public.settings
     set full_name = 'Priya Sharma',
         employer_name = 'Apex Creative Media',
         hourly_rate = 500.00,
         currency = 'INR',
         rounding_minutes = 15,
         default_break_minutes = 30,
         show_earnings_on_report = true
   where user_id = v_uid;

  -- Clean previous entries for clean test
  delete from public.entries where user_id = v_uid;
  delete from public.events where user_id = v_uid;
  delete from public.reports where user_id = v_uid;

  -- Month -2: September 2026 (~15 shifts)
  insert into public.entries (user_id, work_date, type, in_time, out_time, break_minutes, rate)
  values
    (v_uid, '2026-09-01', 'shift', '09:30', '17:30', 30, 450),
    (v_uid, '2026-09-02', 'shift', '10:00', '18:00', 30, 450),
    (v_uid, '2026-09-04', 'shift', '09:15', '17:45', 45, 450),
    (v_uid, '2026-09-07', 'shift', '09:00', '17:00', 30, 450),
    (v_uid, '2026-09-08', 'shift', '10:30', '18:30', 30, 450),
    (v_uid, '2026-09-09', 'shift', '09:30', '16:30', 15, 450),
    (v_uid, '2026-09-11', 'shift', '10:00', '19:00', 60, 450),
    (v_uid, '2026-09-14', 'shift', '09:00', '17:30', 30, 450),
    (v_uid, '2026-09-15', 'shift', '09:30', '17:30', 30, 450),
    (v_uid, '2026-09-16', 'shift', '10:00', '18:00', 30, 450),
    (v_uid, '2026-09-18', 'shift', '09:15', '18:15', 45, 450),
    (v_uid, '2026-09-21', 'shift', '10:00', '17:00', 0, 450),
    (v_uid, '2026-09-22', 'shift', '09:30', '17:30', 30, 450),
    (v_uid, '2026-09-24', 'shift', '21:00', '02:00', 0, 450), -- overnight
    (v_uid, '2026-09-25', 'shift', '10:00', '18:00', 30, 450);

  -- Month -1: October 2026 (~15 shifts + 1 overnight + rate increase to 500)
  insert into public.entries (user_id, work_date, type, in_time, out_time, break_minutes, rate)
  values
    (v_uid, '2026-10-01', 'shift', '09:30', '17:30', 30, 500),
    (v_uid, '2026-10-02', 'shift', '10:00', '18:30', 30, 500),
    (v_uid, '2026-10-05', 'shift', '09:00', '17:00', 30, 500),
    (v_uid, '2026-10-06', 'shift', '09:15', '17:45', 45, 500),
    (v_uid, '2026-10-08', 'shift', '10:00', '19:00', 60, 500),
    (v_uid, '2026-10-09', 'shift', '09:30', '17:30', 30, 500),
    (v_uid, '2026-10-12', 'shift', '10:00', '18:00', 30, 500),
    (v_uid, '2026-10-13', 'shift', '09:00', '17:30', 30, 500),
    (v_uid, '2026-10-14', 'shift', '09:30', '17:30', 30, 500),
    (v_uid, '2026-10-16', 'shift', '10:00', '18:00', 30, 500),
    (v_uid, '2026-10-19', 'shift', '09:15', '18:15', 45, 500),
    (v_uid, '2026-10-20', 'shift', '10:00', '17:00', 0, 500),
    (v_uid, '2026-10-22', 'shift', '21:30', '02:30', 0, 500), -- overnight
    (v_uid, '2026-10-23', 'shift', '10:00', '18:00', 30, 500),
    (v_uid, '2026-10-26', 'shift', '09:30', '17:30', 30, 500);

  -- Month 0: Current Month (November 2026)
  -- 1 three-day event: 'Wedding Expo' (Nov 05 - Nov 07)
  insert into public.events (user_id, name, start_date, end_date, hours_per_day, rate, notes)
  values (v_uid, 'Wedding Expo', '2026-11-05', '2026-11-07', 8.0, 500, 'Fixed stall coordinator')
  returning id into v_event1;

  insert into public.entries (user_id, work_date, type, hours, rate, event_id, notes)
  values
    (v_uid, '2026-11-05', 'event', 8.0, 500, v_event1, 'Fixed stall coordinator'),
    (v_uid, '2026-11-06', 'event', 8.0, 500, v_event1, 'Fixed stall coordinator'),
    (v_uid, '2026-11-07', 'event', 8.0, 500, v_event1, 'Fixed stall coordinator');

  -- 1 one-day event: 'Tech Conference' (Nov 15)
  insert into public.events (user_id, name, start_date, end_date, hours_per_day, rate, notes)
  values (v_uid, 'Tech Conference', '2026-11-15', '2026-11-15', 6.0, 600, 'Speaker session desk')
  returning id into v_event2;

  insert into public.entries (user_id, work_date, type, hours, rate, event_id, notes)
  values
    (v_uid, '2026-11-15', 'event', 6.0, 600, v_event2, 'Speaker session desk');

  -- Normal shifts in November
  insert into public.entries (user_id, work_date, type, in_time, out_time, break_minutes, rate, notes)
  values
    (v_uid, '2026-11-01', 'shift', '09:30', '17:45', 30, 500, 'Sunday project kick-off'),
    (v_uid, '2026-11-02', 'shift', '10:00', '18:00', 30, 500, null),
    (v_uid, '2026-11-09', 'shift', '09:00', '17:30', 30, 500, null),
    (v_uid, '2026-11-10', 'shift', '09:15', '17:45', 45, 500, null),
    (v_uid, '2026-11-12', 'shift', '10:00', '19:00', 60, 500, null),
    (v_uid, '2026-11-16', 'shift', '09:30', '17:30', 30, 500, null),
    (v_uid, '2026-11-18', 'shift', '10:00', '18:00', 30, 500, null),
    (v_uid, '2026-11-20', 'shift', '09:00', '17:30', 30, 500, null),
    (v_uid, '2026-11-23', 'shift', '09:30', '17:30', 30, 500, null),
    (v_uid, '2026-11-25', 'shift', '10:00', '18:00', 30, 500, null);

  -- Mark October 2026 report as sent
  insert into public.reports (user_id, month, total_hours, total_amount, sent_at)
  values (v_uid, '2026-10-01', 112.50, 56250.00, '2026-11-01 10:00:00+05:30');

  raise notice 'Seed data inserted successfully for user %', v_uid;
end;
$$;
