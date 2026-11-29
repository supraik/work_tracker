import { supabase } from '../lib/supabase';
import type { Entry, MonthlySummary } from '../lib/types';
import { todayIST, timeIST, getMonthBoundsIST } from '../lib/time';
import { timeToMinutes } from '../lib/calc';

export async function getOpenShift(): Promise<Entry | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('entries')
    .select('*, event:events(*)')
    .eq('user_id', user.id)
    .eq('type', 'shift')
    .is('out_time', null)
    .maybeSingle();

  if (error) {
    console.error('Error fetching open shift:', error.message);
    return null;
  }

  return data as Entry | null;
}

export async function clockIn(customInTime?: string, customWorkDate?: string): Promise<Entry> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const workDate = customWorkDate || todayIST();
  const inTime = customInTime || timeIST();

  const { data, error } = await supabase
    .from('entries')
    .insert({
      user_id: user.id,
      work_date: workDate,
      type: 'shift',
      in_time: inTime,
      out_time: null,
      break_minutes: 0,
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23505' || error.message.includes('entries_one_open_shift')) {
      throw new Error('You already have an open shift. Clock out first.');
    }
    console.error('Error clocking in:', error.message);
    throw new Error('Could not clock in. Please try again.');
  }

  return data as Entry;
}

export async function clockOut(
  entryId: string,
  breakMinutes = 0,
  customOutTime?: string
): Promise<Entry> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const outTime = customOutTime || timeIST();

  const { data, error } = await supabase
    .from('entries')
    .update({
      out_time: outTime,
      break_minutes: breakMinutes,
    })
    .eq('id', entryId)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) {
    // Check for trigger custom errors
    if (error.message.includes('In time and out time cannot be the same')) {
      throw new Error('In time and out time cannot be the same');
    }
    if (error.message.includes('Break is longer than the shift')) {
      throw new Error('Break is longer than the shift');
    }
    console.error('Error clocking out:', error.message);
    throw new Error('Failed to clock out. Please check times and try again.');
  }

  return data as Entry;
}

export async function getTodayEntries(): Promise<Entry[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const today = todayIST();
  const { data, error } = await supabase
    .from('entries')
    .select('*, event:events(*)')
    .eq('user_id', user.id)
    .eq('work_date', today)
    .order('in_time', { ascending: true, nullsFirst: false });

  if (error) {
    console.error("Error fetching today's entries:", error.message);
    return [];
  }

  return (data || []) as Entry[];
}

export async function getMonthEntries(monthStr: string): Promise<Entry[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { start, end } = getMonthBoundsIST(monthStr);

  const { data, error } = await supabase
    .from('entries')
    .select('*, event:events(*)')
    .eq('user_id', user.id)
    .gte('work_date', start)
    .lte('work_date', end)
    .order('work_date', { ascending: false })
    .order('in_time', { ascending: true, nullsFirst: false });

  if (error) {
    console.error('Error fetching month entries:', error.message);
    return [];
  }

  return (data || []) as Entry[];
}

export async function getMonthlySummaries(): Promise<MonthlySummary[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('monthly_summary')
    .select('*')
    .eq('user_id', user.id)
    .order('month', { ascending: true })
    .limit(12);

  if (error) {
    console.error('Error fetching monthly summary view:', error.message);
    return [];
  }

  return (data || []) as MonthlySummary[];
}

export async function getMonthMiniSummary(monthStr?: string): Promise<{ totalHours: number; totalAmount: number; daysWorked: number }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { totalHours: 0, totalAmount: 0, daysWorked: 0 };

  const currentMonth = monthStr || todayIST().slice(0, 7);
  const { start, end } = getMonthBoundsIST(currentMonth);

  const { data, error } = await supabase
    .from('entries')
    .select('work_date, hours, amount')
    .eq('user_id', user.id)
    .gte('work_date', start)
    .lte('work_date', end)
    .not('hours', 'is', null);

  if (error || !data) {
    return { totalHours: 0, totalAmount: 0, daysWorked: 0 };
  }

  const daysSet = new Set<string>();
  let totalHours = 0;
  let totalAmount = 0;

  for (const item of data) {
    if (item.work_date) daysSet.add(item.work_date);
    totalHours += Number(item.hours) || 0;
    totalAmount += Number(item.amount) || 0;
  }

  return {
    totalHours: Math.round(totalHours * 100) / 100,
    totalAmount: Math.round(totalAmount * 100) / 100,
    daysWorked: daysSet.size,
  };
}

export async function saveShift(shift: {
  id?: string;
  work_date: string;
  in_time: string;
  out_time: string;
  break_minutes: number;
  rate?: number | null;
  notes?: string | null;
}): Promise<Entry> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const payload: Record<string, unknown> = {
    user_id: user.id,
    work_date: shift.work_date,
    type: 'shift',
    in_time: shift.in_time,
    out_time: shift.out_time,
    break_minutes: shift.break_minutes || 0,
    notes: shift.notes || null,
  };

  if (shift.rate !== undefined && shift.rate !== null) {
    payload.rate = shift.rate;
  }

  let query;
  if (shift.id) {
    query = supabase.from('entries').update(payload).eq('id', shift.id).eq('user_id', user.id);
  } else {
    query = supabase.from('entries').insert(payload);
  }

  const { data, error } = await query.select().single();

  if (error) {
    if (error.message.includes('In time and out time cannot be the same')) {
      throw new Error('In time and out time cannot be the same');
    }
    if (error.message.includes('Break is longer than the shift')) {
      throw new Error('Break is longer than the shift');
    }
    console.error('Error saving shift:', error.message);
    throw new Error('Failed to save shift. Please try again.');
  }

  return data as Entry;
}

export async function updateEventEntry(
  entryId: string,
  hours: number,
  notes?: string | null
): Promise<Entry> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('entries')
    .update({
      hours,
      notes: notes || null,
      is_override: true,
    })
    .eq('id', entryId)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) {
    console.error('Error updating event entry:', error.message);
    throw new Error('Failed to update event entry.');
  }

  return data as Entry;
}

export async function deleteEntry(entryId: string): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { error } = await supabase
    .from('entries')
    .delete()
    .eq('id', entryId)
    .eq('user_id', user.id);

  if (error) {
    console.error('Error deleting entry:', error.message);
    throw new Error('Failed to delete entry.');
  }
}

/**
 * Checks if a shift time range overlaps with existing shifts on the same work_date.
 */
export async function checkShiftOverlap(
  workDate: string,
  inTime: string,
  outTime: string,
  excludeId?: string
): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('entries')
    .select('id, in_time, out_time')
    .eq('user_id', user.id)
    .eq('work_date', workDate)
    .eq('type', 'shift')
    .not('out_time', 'is', null);

  if (!data || data.length === 0) return null;

  try {
    const newIn = timeToMinutes(inTime);
    let newOut = timeToMinutes(outTime);
    if (newOut < newIn) newOut += 1440; // overnight

    for (const item of data) {
      if (excludeId && item.id === excludeId) continue;
      if (!item.in_time || !item.out_time) continue;

      const itemIn = timeToMinutes(item.in_time);
      let itemOut = timeToMinutes(item.out_time);
      if (itemOut < itemIn) itemOut += 1440;

      // Check overlap: max(startA, startB) < min(endA, endB)
      const maxStart = Math.max(newIn, itemIn);
      const minEnd = Math.min(newOut, itemOut);

      if (maxStart < minEnd) {
        return `${item.in_time.slice(0, 5)}–${item.out_time.slice(0, 5)}`;
      }
    }
  } catch {
    // If parse error, ignore overlap check
  }

  return null;
}
