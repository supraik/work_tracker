import type { Entry } from '../lib/types';
import { supabase } from '../lib/supabase';
import { getCurrentUser } from '../lib/auth';
import { todayIST } from '../lib/time';

export async function exportAllDataCsv(): Promise<Blob> {
  const user = await getCurrentUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('entries')
    .select('*, event:events(*)')
    .eq('user_id', user.id)
    .order('work_date', { ascending: false });

  if (error || !data) {
    throw new Error('Failed to fetch entries for backup');
  }

  const entries = data as Entry[];
  const headers = [
    'work_date',
    'type',
    'event_name',
    'in_time',
    'out_time',
    'break_minutes',
    'hours',
    'rate',
    'amount',
    'notes',
  ];

  const rows = entries.map((e) => {
    return [
      e.work_date,
      e.type,
      e.event?.name ? `"${e.event.name.replace(/"/g, '""')}"` : '',
      e.in_time || '',
      e.out_time || '',
      e.break_minutes || 0,
      e.hours != null ? e.hours : '',
      e.rate != null ? e.rate : '',
      e.amount != null ? e.amount : '',
      e.notes ? `"${e.notes.replace(/"/g, '""')}"` : '',
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
}

export function getBackupFileName(): string {
  return `work-tracker-backup_${todayIST()}.csv`;
}
