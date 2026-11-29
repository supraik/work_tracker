import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

/**
 * Returns the signed-in user from the locally cached session.
 *
 * Unlike `supabase.auth.getUser()`, this does NOT make a network round-trip
 * to the auth server on every call. Data access is still protected by Row
 * Level Security on the server, so the local session is sufficient here.
 */
export async function getCurrentUser(): Promise<User | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}
