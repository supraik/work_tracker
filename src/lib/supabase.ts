import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

/**
 * False when the build had no Supabase settings (e.g. env vars not set on Vercel).
 * Vite bakes these in at BUILD time, so adding them later requires a redeploy.
 */
export const isSupabaseConfigured = supabaseUrl.startsWith('https://') && supabaseAnonKey.length > 0;

if (!isSupabaseConfigured) {
  console.error(
    'Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (in .env locally, or in your host’s environment variables) and rebuild.',
  );
}

// createClient throws on an empty URL, which would crash the whole app before it can
// show anything. Use a harmless placeholder so the app can render a clear setup message.
export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://not-configured.invalid',
  isSupabaseConfigured ? supabaseAnonKey : 'not-configured',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: isSupabaseConfigured,
      detectSessionInUrl: isSupabaseConfigured,
      flowType: 'implicit',
    },
  },
);
