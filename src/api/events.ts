import { supabase } from '../lib/supabase';
import { getCurrentUser } from '../lib/auth';
import type { EventItem } from '../lib/types';

export async function getEvents(): Promise<EventItem[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('user_id', user.id)
    .order('start_date', { ascending: false });

  if (error) {
    console.error('Error fetching events:', error.message);
    return [];
  }

  return (data || []) as EventItem[];
}

export async function createEvent(eventData: {
  name: string;
  start_date: string;
  end_date: string;
  hours_per_day: number;
  rate?: number | null;
  notes?: string | null;
}): Promise<string> {
  const user = await getCurrentUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase.rpc('create_event_with_entries', {
    p_name: eventData.name.trim(),
    p_start: eventData.start_date,
    p_end: eventData.end_date,
    p_hours: Number(eventData.hours_per_day),
    p_rate: eventData.rate !== undefined && eventData.rate !== null ? Number(eventData.rate) : null,
    p_notes: eventData.notes ? eventData.notes.trim() : null,
  });

  if (error) {
    console.error('Error creating event:', error.message);
    throw new Error(error.message || 'Failed to create event');
  }

  return data as string;
}

export async function updateEvent(
  id: string,
  eventData: {
    name: string;
    start_date: string;
    end_date: string;
    hours_per_day: number;
    rate?: number | null;
    notes?: string | null;
  }
): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error('Not authenticated');

  const { error } = await supabase.rpc('update_event_with_entries', {
    p_id: id,
    p_name: eventData.name.trim(),
    p_start: eventData.start_date,
    p_end: eventData.end_date,
    p_hours: Number(eventData.hours_per_day),
    p_rate: eventData.rate !== undefined && eventData.rate !== null ? Number(eventData.rate) : null,
    p_notes: eventData.notes ? eventData.notes.trim() : null,
  });

  if (error) {
    console.error('Error updating event:', error.message);
    throw new Error(error.message || 'Failed to update event');
  }
}

export async function deleteEvent(id: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error('Not authenticated');

  const { error } = await supabase
    .from('events')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    console.error('Error deleting event:', error.message);
    throw new Error('Failed to delete event');
  }
}

/**
 * Checks if there are existing entries between start_date and end_date.
 */
export async function checkEventDateConflicts(
  startDate: string,
  endDate: string,
  excludeEventId?: string
): Promise<string[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  const { data } = await supabase
    .from('entries')
    .select('work_date, event_id')
    .eq('user_id', user.id)
    .gte('work_date', startDate)
    .lte('work_date', endDate);
  if (!data || data.length === 0) return [];

  // Exclude this event's own days in JS: a SQL `event_id <> X` filter would also
  // drop every shift (event_id IS NULL), so edited events never saw shift conflicts.
  const others = excludeEventId ? data.filter((d) => d.event_id !== excludeEventId) : data;
  return Array.from(new Set(others.map((d) => d.work_date as string))).sort();
}
