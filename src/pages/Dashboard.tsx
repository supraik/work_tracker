import React, { useState, useEffect, useCallback } from 'react';
import type { Entry, MonthlySummary } from '../lib/types';
import { getMonthEntries, getMonthlySummaries } from '../api/entries';
import { todayIST, formatIST, getMonthBoundsIST } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { MonthPicker } from '../components/MonthPicker';
import { StatCard } from '../components/StatCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { subMonths, parseISO, format, getDaysInMonth } from 'date-fns';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';

interface DailyChartData {
  day: number;
  dateStr: string;
  shiftHours: number;
  eventHours: number;
  totalHours: number;
  totalEarnings: number;
}

interface MonthlyTrendData {
  monthKey: string;
  monthLabel: string;
  hours: number;
  earnings: number;
}

export const Dashboard: React.FC = () => {
  const [currentMonth, setCurrentMonth] = useState(todayIST().slice(0, 7));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [allSummaries, setAllSummaries] = useState<MonthlySummary[]>([]);
  const [prevMonthSummary, setPrevMonthSummary] = useState<{ hours: number; amount: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [trendMetric, setTrendMetric] = useState<'earnings' | 'hours'>('earnings');

  const loadData = useCallback(async () => {
    try {
      const prevMonthStr = format(subMonths(parseISO(`${currentMonth}-01`), 1), 'yyyy-MM');
      const [currEntries, summaries, prevEntries] = await Promise.all([
        getMonthEntries(currentMonth),
        getMonthlySummaries(),
        getMonthEntries(prevMonthStr),
      ]);

      setEntries(currEntries);
      setAllSummaries(summaries);

      if (prevEntries.length > 0) {
        const pHours = prevEntries.reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
        const pAmount = prevEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
        setPrevMonthSummary({ hours: pHours, amount: pAmount });
      } else {
        setPrevMonthSummary(null);
      }
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [currentMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Current Month Stats Calculation
  const totalHours = entries.reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
  const totalAmount = entries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const shiftHours = entries
    .filter((e) => e.type === 'shift')
    .reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
  const shiftAmount = entries
    .filter((e) => e.type === 'shift')
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const eventHours = entries
    .filter((e) => e.type === 'event')
    .reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
  const eventAmount = entries
    .filter((e) => e.type === 'event')
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const daysWorkedSet = new Set(entries.map((e) => e.work_date));
  const daysWorked = daysWorkedSet.size;
  const avgHoursPerDay = daysWorked > 0 ? Math.round((totalHours / daysWorked) * 100) / 100 : 0;

  // Comparisons with previous month
  const prevMonthDate = subMonths(parseISO(`${currentMonth}-01`), 1);
  const prevMonthLabel = format(prevMonthDate, 'MMM');

  const hoursDiffPercent =
    prevMonthSummary && prevMonthSummary.hours > 0
      ? Math.round(((totalHours - prevMonthSummary.hours) / prevMonthSummary.hours) * 100)
      : null;

  const earningsDiffPercent =
    prevMonthSummary && prevMonthSummary.amount > 0
      ? Math.round(((totalAmount - prevMonthSummary.amount) / prevMonthSummary.amount) * 100)
      : null;

  // Build Daily Chart Data (Day 1..N of Month)
  const daysInMonthCount = getDaysInMonth(parseISO(`${currentMonth}-01`));
  const dailyMap: Record<number, { shiftHours: number; eventHours: number; totalEarnings: number }> = {};
  for (let i = 1; i <= daysInMonthCount; i++) {
    dailyMap[i] = { shiftHours: 0, eventHours: 0, totalEarnings: 0 };
  }

  for (const entry of entries) {
    const dayNum = parseInt(entry.work_date.slice(8, 10), 10);
    if (dailyMap[dayNum]) {
      const h = Number(entry.hours) || 0;
      const amt = Number(entry.amount) || 0;
      if (entry.type === 'shift') {
        dailyMap[dayNum].shiftHours += h;
      } else {
        dailyMap[dayNum].eventHours += h;
      }
      dailyMap[dayNum].totalEarnings += amt;
    }
  }

  const dailyChartData: DailyChartData[] = [];
  for (let i = 1; i <= daysInMonthCount; i++) {
    const sh = Math.round(dailyMap[i].shiftHours * 100) / 100;
    const eh = Math.round(dailyMap[i].eventHours * 100) / 100;
    dailyChartData.push({
      day: i,
      dateStr: `${currentMonth}-${i < 10 ? '0' : ''}${i}`,
      shiftHours: sh,
      eventHours: eh,
      totalHours: Math.round((sh + eh) * 100) / 100,
      totalEarnings: Math.round(dailyMap[i].totalEarnings * 100) / 100,
    });
  }

  // Build 12-Month Line Chart Data
  const monthlyTrendData: MonthlyTrendData[] = allSummaries.map((s) => {
    const mStr = s.month.slice(0, 7);
    return {
      monthKey: mStr,
      monthLabel: format(parseISO(`${mStr}-01`), 'MMM yy'),
      hours: Number(s.total_hours) || 0,
      earnings: Number(s.total_amount) || 0,
    };
  });

  // Ensure current month is represented in trend chart if not in view yet
  if (!monthlyTrendData.some((item) => item.monthKey === currentMonth)) {
    monthlyTrendData.push({
      monthKey: currentMonth,
      monthLabel: format(parseISO(`${currentMonth}-01`), 'MMM yy'),
      hours: totalHours,
      earnings: totalAmount,
    });
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-5 space-y-5 pb-28">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Dashboard</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Monthly insights, earnings trends, and workload charts
        </p>
      </div>

      {/* Month Picker */}
      <MonthPicker currentMonth={currentMonth} onChange={(m) => setCurrentMonth(m)} />

      {loading ? (
        <LoadingSpinner message="Calculating analytics..." />
      ) : (
        <>
          {/* Stat Cards (2x2 Grid) */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              title="Total Hours"
              value={`${formatHoursDecimal(totalHours)} hrs`}
              comparison={
                hoursDiffPercent !== null
                  ? { diffPercent: hoursDiffPercent, prevMonthLabel }
                  : null
              }
            />

            <StatCard
              title="Total Earnings"
              value={formatCurrency(totalAmount)}
              highlight
              comparison={
                earningsDiffPercent !== null
                  ? { diffPercent: earningsDiffPercent, prevMonthLabel }
                  : null
              }
            />

            <StatCard
              title="Days Worked"
              value={`${daysWorked} days`}
              subtitle={`${daysInMonthCount - daysWorked} days off`}
            />

            <StatCard
              title="Avg Hours / Day"
              value={`${formatHoursDecimal(avgHoursPerDay)} hrs`}
              subtitle="Per working day"
            />
          </div>

          {/* Split Summary: Shifts vs Events */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <h2 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Workload Split
            </h2>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-100 dark:border-emerald-900">
                <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                  ⏱ Shifts
                </span>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {formatHoursDecimal(shiftHours)} hrs
                </p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                  {formatCurrency(shiftAmount)}
                </p>
              </div>

              <div className="p-3 bg-purple-50 dark:bg-purple-950/40 rounded-2xl border border-purple-100 dark:border-purple-900">
                <span className="text-[11px] font-semibold text-purple-800 dark:text-purple-300">
                  ✨ Events
                </span>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {formatHoursDecimal(eventHours)} hrs
                </p>
                <p className="text-xs text-purple-600 dark:text-purple-400 font-semibold">
                  {formatCurrency(eventAmount)}
                </p>
              </div>
            </div>
          </div>

          {/* Daily Stacked Bar Chart */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Daily Hours Distribution
              </h2>
              <span className="text-xs text-slate-400">
                {formatIST(getMonthBoundsIST(currentMonth).start, 'MMMM yyyy')}
              </span>
            </div>

            <div className="h-56 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyChartData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload as DailyChartData;
                        return (
                          <div className="bg-slate-900 text-white p-2.5 rounded-xl shadow-xl text-xs space-y-1">
                            <p className="font-bold text-slate-200">
                              {formatIST(data.dateStr, 'dd MMM yyyy')}
                            </p>
                            <p>Shift: {data.shiftHours} hrs</p>
                            <p>Event: {data.eventHours} hrs</p>
                            <p className="font-bold text-emerald-400 border-t border-slate-700 pt-1">
                              Total: {data.totalHours} hrs · {formatCurrency(data.totalEarnings)}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="shiftHours" name="Shift Hours" stackId="a" fill="#059669" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="eventHours" name="Event Hours" stackId="a" fill="#9333ea" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 12-Month Progression Trend Line Chart */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Monthly Trend
                </h2>
                <p className="text-[11px] text-slate-400">Tap any point to jump to that month</p>
              </div>

              <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTrendMetric('earnings')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                    trendMetric === 'earnings'
                      ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Earnings
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMetric('hours')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                    trendMetric === 'hours'
                      ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Hours
                </button>
              </div>
            </div>

            <div className="h-52 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={monthlyTrendData}
                  margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  onClick={(e: any) => {
                    if (e && e.activePayload && e.activePayload.length) {
                      const clicked = e.activePayload[0].payload as MonthlyTrendData;
                      if (clicked.monthKey) {
                        setCurrentMonth(clicked.monthKey);
                      }
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="monthLabel" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload as MonthlyTrendData;
                        return (
                          <div className="bg-slate-900 text-white p-2.5 rounded-xl shadow-xl text-xs space-y-1 cursor-pointer">
                            <p className="font-bold text-slate-200">{data.monthLabel}</p>
                            <p>Hours: {data.hours} hrs</p>
                            <p className="font-bold text-emerald-400">
                              Earnings: {formatCurrency(data.earnings)}
                            </p>
                            <p className="text-[10px] text-slate-400 pt-1">Tap to view month</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey={trendMetric === 'earnings' ? 'earnings' : 'hours'}
                    stroke={trendMetric === 'earnings' ? '#059669' : '#3b82f6'}
                    strokeWidth={3}
                    dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
