import { supabase } from '../lib/supabase';
import { getCurrentUser } from '../lib/auth';
import type { Settings } from '../lib/types';

export async function getSettings(): Promise<Settings | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    console.error('Error fetching settings:', error.message);
    throw new Error('Could not load settings. Please check connection.');
  }

  // If no settings row exists yet, attempt to insert one
  if (!data) {
    const defaultSettings: Partial<Settings> = {
      user_id: user.id,
      full_name: '',
      employer_name: '',
      hourly_rate: 0,
      currency: 'INR',
      rounding_minutes: 0,
      default_break_minutes: 0,
      show_earnings_on_report: true,
    };
    const { data: inserted, error: insertError } = await supabase
      .from('settings')
      .insert(defaultSettings)
      .select()
      .single();

    if (insertError) {
      console.error('Error creating default settings:', insertError.message);
      return defaultSettings as Settings;
    }
    return inserted as Settings;
  }

  return data as Settings;
}

export async function updateSettings(updates: Partial<Settings>): Promise<Settings> {
  const user = await getCurrentUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('settings')
    .update(updates)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) {
    console.error('Error updating settings:', error.message);
    throw new Error('Failed to save settings. Please try again.');
  }

  return data as Settings;
}
