import type { Settings } from './types';

/** The app needs a name (for reports) and a positive hourly rate before use. */
export function isProfileComplete(s: Pick<Settings, 'full_name' | 'hourly_rate'> | null): boolean {
  return !!s && s.full_name.trim().length > 0 && Number(s.hourly_rate) > 0;
}
