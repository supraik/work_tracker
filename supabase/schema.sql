-- =========================================================
-- Work Hours & Earnings Tracker - Database Schema (Supabase)
-- =========================================================

-- 1. SETTINGS: one row per user
create table if not exists public.settings (
  user_id              uuid primary key references auth.users(id) on delete cascade,
  full_name            text not null default '',
  employer_name        text not null default '',
  hourly_rate          numeric(10,2) not null default 0 check (hourly_rate >= 0),
  currency             text not null default 'INR',
  rounding_minutes     int  not null default 0 check (rounding_minutes in (0,5,10,15,30)),
  default_break_minutes int not null default 0 check (default_break_minutes between 0 and 720),
  show_earnings_on_report boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- 2. EVENTS: multi-day work with fixed hours per day
create table if not exists public.events (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name           text not null check (length(trim(name)) > 0),
  start_date     date not null,
  end_date       date not null,
  hours_per_day  numeric(5,2) not null check (hours_per_day > 0 and hours_per_day <= 24),
  rate           numeric(10,2) check (rate is null or rate >= 0),  -- null = use settings.hourly_rate
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (end_date >= start_date),
  check (end_date - start_date <= 60)   -- sanity limit: max 61 days
);

-- 3. ENTRIES: one row per shift or per event day
create table if not exists public.entries (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  work_date      date not null,                  -- IST date the work STARTED
  type           text not null check (type in ('shift','event')),
  in_time        time,                            -- shifts only
  out_time       time,                            -- shifts only; null = shift still open
  break_minutes  int not null default 0 check (break_minutes between 0 and 720),
  hours          numeric(5,2),                    -- set by trigger for shifts; given for events
  rate           numeric(10,2),                   -- copied at insert; never recalculated later
  amount         numeric(12,2) generated always as (round(coalesce(hours,0) * coalesce(rate,0), 2)) stored,
  event_id       uuid references public.events(id) on delete cascade,
  is_override    boolean not null default false,  -- event day manually edited by user
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (
    (type = 'shift' and in_time is not null and event_id is null)
    or
    (type = 'event' and event_id is not null and in_time is null and out_time is null and hours is not null)
  )
);

create index if not exists entries_user_date_idx on public.entries (user_id, work_date);
create index if not exists entries_event_idx     on public.entries (event_id);

-- Only one open (not clocked-out) shift at a time
create unique index if not exists entries_one_open_shift
  on public.entries (user_id)
  where type = 'shift' and out_time is null;

-- 4. REPORTS: which months have been sent to the employer
create table if not exists public.reports (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month         date not null check (extract(day from month) = 1),  -- first day of month
  total_hours   numeric(8,2) not null,
  total_amount  numeric(12,2) not null,
  sent_at       timestamptz not null default now(),
  unique (user_id, month)
);

-- =========================================================
-- TRIGGERS & FUNCTIONS
-- =========================================================

-- Calculate hours for shifts, fill default rate, apply rounding
create or replace function public.compute_entry()
returns trigger
language plpgsql
as $$
declare
  v_mins     int;
  v_round    int;
  v_rate     numeric;
begin
  -- Default rate from settings if not supplied
  if new.rate is null then
    select hourly_rate into v_rate from public.settings where user_id = new.user_id;
    new.rate := coalesce(v_rate, 0);
  end if;

  if new.type = 'shift' then
    if new.out_time is null then
      new.hours := null;   -- open shift
    else
      v_mins := (extract(epoch from (new.out_time - new.in_time)) / 60)::int;
      if v_mins = 0 then
        raise exception 'In time and out time cannot be the same';
      end if;
      if v_mins < 0 then
        v_mins := v_mins + 1440;   -- overnight shift
      end if;
      v_mins := v_mins - new.break_minutes;
      if v_mins <= 0 then
        raise exception 'Break is longer than the shift';
      end if;

      select rounding_minutes into v_round from public.settings where user_id = new.user_id;
      if coalesce(v_round, 0) > 0 then
        v_mins := (round(v_mins::numeric / v_round) * v_round)::int;
      end if;

      new.hours := round(v_mins / 60.0, 2);
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists entries_compute on public.entries;
create trigger entries_compute
before insert or update on public.entries
for each row execute function public.compute_entry();

-- Generic updated_at trigger for settings and events
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
for each row execute function public.touch_updated_at();

drop trigger if exists events_touch on public.events;
create trigger events_touch before update on public.events
for each row execute function public.touch_updated_at();

-- Auto-create a settings row when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.settings (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- =========================================================
-- EVENT FUNCTIONS (atomic create and update)
-- =========================================================

-- Create an event and one entry per day, in a single transaction
create or replace function public.create_event_with_entries(
  p_name text,
  p_start date,
  p_end date,
  p_hours numeric,
  p_rate numeric default null,
  p_notes text default null
) returns uuid
language plpgsql
security invoker
as $$
declare
  v_id uuid;
begin
  if p_end < p_start then
    raise exception 'End date is before start date';
  end if;

  insert into public.events (name, start_date, end_date, hours_per_day, rate, notes)
  values (p_name, p_start, p_end, p_hours, p_rate, p_notes)
  returning id into v_id;

  insert into public.entries (work_date, type, hours, rate, event_id, notes)
  select d::date, 'event', p_hours, p_rate, v_id, p_notes
  from generate_series(p_start, p_end, interval '1 day') as d;

  return v_id;
end;
$$;

-- Update an event: sync its daily entries to the new range and hours
create or replace function public.update_event_with_entries(
  p_id uuid,
  p_name text,
  p_start date,
  p_end date,
  p_hours numeric,
  p_rate numeric default null,
  p_notes text default null
) returns void
language plpgsql
security invoker
as $$
begin
  if p_end < p_start then
    raise exception 'End date is before start date';
  end if;

  update public.events
     set name = p_name, start_date = p_start, end_date = p_end,
         hours_per_day = p_hours, rate = p_rate, notes = p_notes
   where id = p_id;

  if not found then
    raise exception 'Event not found';
  end if;

  -- Remove days outside the new range
  delete from public.entries
   where event_id = p_id and (work_date < p_start or work_date > p_end);

  -- Add missing days
  insert into public.entries (work_date, type, hours, rate, event_id, notes)
  select d::date, 'event', p_hours, p_rate, p_id, p_notes
  from generate_series(p_start, p_end, interval '1 day') as d
  where not exists (
    select 1 from public.entries e where e.event_id = p_id and e.work_date = d::date
  );

  -- Update hours/rate on days the user has NOT manually overridden
  update public.entries
     set hours = p_hours,
         rate  = coalesce(p_rate, (select hourly_rate from public.settings where user_id = auth.uid()))
   where event_id = p_id and is_override = false;
end;
$$;

-- =========================================================
-- MONTHLY SUMMARY VIEW
-- =========================================================
create or replace view public.monthly_summary
with (security_invoker = true) as
select
  user_id,
  date_trunc('month', work_date)::date as month,
  count(distinct work_date)            as days_worked,
  coalesce(sum(hours), 0)              as total_hours,
  coalesce(sum(amount), 0)             as total_amount
from public.entries
where hours is not null
group by user_id, date_trunc('month', work_date);

-- =========================================================
-- ROW LEVEL SECURITY (mandatory)
-- =========================================================
alter table public.settings enable row level security;
alter table public.events   enable row level security;
alter table public.entries  enable row level security;
alter table public.reports  enable row level security;

drop policy if exists "own settings" on public.settings;
create policy "own settings" on public.settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own events" on public.events;
create policy "own events" on public.events
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own entries" on public.entries;
create policy "own entries" on public.entries
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own reports" on public.reports;
create policy "own reports" on public.reports
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
