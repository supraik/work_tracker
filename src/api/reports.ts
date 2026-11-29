import { supabase } from '../lib/supabase';
import { getCurrentUser } from '../lib/auth';
import type { ReportItem } from '../lib/types';
import { getMonthBoundsIST } from '../lib/time';

export async function getReportForMonth(monthStr: string): Promise<ReportItem | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const { monthFirstDay } = getMonthBoundsIST(monthStr);

  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('user_id', user.id)
    .eq('month', monthFirstDay)
    .maybeSingle();

  if (error) {
    console.error('Error fetching report:', error.message);
    return null;
  }

  return data as ReportItem | null;
}

/**
 * Sent reports for the given months ('YYYY-MM-01'). Used only for warnings, so
 * failures return [] rather than blocking the user from saving.
 */
export async function getSentReports(months: string[]): Promise<ReportItem[]> {
  const user = await getCurrentUser();
  if (!user || months.length === 0) return [];

  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('user_id', user.id)
    .in('month', months);

  if (error) {
    console.error('Error fetching sent reports:', error.message);
    return [];
  }
  return (data || []) as ReportItem[];
}

export async function markReportAsSent(
  monthStr: string,
  totalHours: number,
  totalAmount: number
): Promise<ReportItem> {
  const user = await getCurrentUser();
  if (!user) throw new Error('Not authenticated');

  const { monthFirstDay } = getMonthBoundsIST(monthStr);

  const { data, error } = await supabase
    .from('reports')
    .upsert(
      {
        user_id: user.id,
        month: monthFirstDay,
        total_hours: totalHours,
        total_amount: totalAmount,
        sent_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,month' }
    )
    .select()
    .single();

  if (error) {
    console.error('Error marking report as sent:', error.message);
    throw new Error('Failed to record report status');
  }

  return data as ReportItem;
}
