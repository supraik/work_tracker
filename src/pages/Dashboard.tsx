import React, { useState, useEffect, useCallback } from 'react';
import type { Entry, MonthlySummary } from '../lib/types';
import { getMonthEntries, getMonthlySummaries } from '../api/entries';
import { todayIST, formatIST } from '../lib/time';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { useThemeColors } from '../lib/useThemeColors';
import { MonthPicker } from '../components/MonthPicker';
import { StatCard } from '../components/StatCard';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Icon } from '../components/Icon';
import { subMonths, parseISO, format, getDaysInMonth } from 'date-fns';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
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

const TooltipCard: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="bg-surface border border-line rounded-xl px-3 py-2.5 text-xs space-y-1 shadow-sm">{children}</div>
);

export const Dashboard: React.FC = () => {
  const [currentMonth, setCurrentMonth] = useState(todayIST().slice(0, 7));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [allSummaries, setAllSummaries] = useState<MonthlySummary[]>([]);
  const [prevMonthSummary, setPrevMonthSummary] = useState<{ hours: number; amount: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [trendMetric, setTrendMetric] = useState<'earnings' | 'hours'>('earnings');
  const c = useThemeColors();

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

  // Accessible text summaries
  const busiestDay = dailyChartData.reduce<DailyChartData | null>(
    (best, d) => (d.totalHours > 0 && (!best || d.totalHours > best.totalHours) ? d : best),
    null,
  );
  const dailySummaryText =
    totalHours > 0
      ? `${formatHoursDecimal(totalHours)} hours across ${daysWorked} days.${
          busiestDay ? ` Busiest day: ${formatIST(busiestDay.dateStr, 'd MMM')} with ${busiestDay.totalHours} hours.` : ''
        }`
      : 'No hours logged this month.';
  const trendSummaryText = monthlyTrendData
    .map((m) => `${m.monthLabel}: ${trendMetric === 'earnings' ? formatCurrency(m.earnings) : `${m.hours} hours`}`)
    .join(', ');

  const splitTotal = shiftHours + eventHours;
  const shiftPct = splitTotal > 0 ? (shiftHours / splitTotal) * 100 : 0;

  const axisTick = { fontSize: 10, fill: c['ink-3'], fontFamily: '"Geist Mono", ui-monospace, monospace' };

  return (
    <div className="page">
      <MonthPicker currentMonth={currentMonth} onChange={(m) => setCurrentMonth(m)} />

      {loading ? (
        <LoadingSpinner message="Crunching numbers" />
      ) : (
        <>
          {/* Stat Cards (2x2 Grid) */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              title="Earnings"
              value={formatCurrency(totalAmount)}
              highlight
              comparison={earningsDiffPercent !== null ? { diffPercent: earningsDiffPercent, prevMonthLabel } : null}
            />
            <StatCard
              title="Hours"
              value={`${formatHoursDecimal(totalHours)}h`}
              comparison={hoursDiffPercent !== null ? { diffPercent: hoursDiffPercent, prevMonthLabel } : null}
            />
            <StatCard title="Days worked" value={`${daysWorked}`} subtitle={`${daysInMonthCount - daysWorked} days off`} />
            <StatCard title="Avg per day" value={`${formatHoursDecimal(avgHoursPerDay)}h`} subtitle="On days worked" />
          </div>

          {/* Split: Shifts vs Events */}
          <section className="card p-5">
            <h2 className="text-[13px] text-ink-3">Shifts vs events</h2>
            <div
              className="mt-3 flex h-2 rounded-full overflow-hidden bg-sunken"
              role="img"
              aria-label={`Shifts ${formatHoursDecimal(shiftHours)} hours, events ${formatHoursDecimal(eventHours)} hours`}
            >
              {splitTotal > 0 && (
                <>
                  <span className="bg-ink h-full transition-all duration-500" style={{ width: `${shiftPct}%` }} />
                  <span className="bg-event h-full transition-all duration-500" style={{ width: `${100 - shiftPct}%` }} />
                </>
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <p className="flex items-center gap-2 text-[13px] text-ink-2">
                  <span className="w-2 h-2 rounded-full bg-ink" aria-hidden="true" /> Shifts
                </p>
                <p className="num text-[17px] text-ink mt-1">{formatHoursDecimal(shiftHours)}h</p>
                <p className="num text-xs text-ink-3">{formatCurrency(shiftAmount)}</p>
              </div>
              <div>
                <p className="flex items-center gap-2 text-[13px] text-ink-2">
                  <span className="w-2 h-2 rounded-full bg-event" aria-hidden="true" /> Events
                </p>
                <p className="num text-[17px] text-ink mt-1">{formatHoursDecimal(eventHours)}h</p>
                <p className="num text-xs text-ink-3">{formatCurrency(eventAmount)}</p>
              </div>
            </div>
          </section>

          {/* Daily Stacked Bar Chart */}
          <section className="card p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[13px] text-ink-3">Hours per day</h2>
              <div className="flex items-center gap-3 text-[11px] text-ink-3" aria-hidden="true">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-ink" /> Shift
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-event" /> Event
                </span>
              </div>
            </div>
            <p className="sr-only">{dailySummaryText}</p>

            <div className="h-52 w-full mt-4" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyChartData} margin={{ top: 4, right: 0, left: -28, bottom: 0 }} barCategoryGap="22%">
                  <CartesianGrid vertical={false} stroke={c.line} />
                  <XAxis dataKey="day" tick={axisTick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} />
                  <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: c.sunken }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload as DailyChartData;
                        return (
                          <TooltipCard>
                            <p className="font-medium text-ink">{formatIST(data.dateStr, 'EEE, d MMM')}</p>
                            <p className="num text-ink-2">Shift {data.shiftHours}h · Event {data.eventHours}h</p>
                            <p className="num text-ink pt-1 border-t border-line">
                              {data.totalHours}h · {formatCurrency(data.totalEarnings)}
                            </p>
                          </TooltipCard>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="shiftHours" name="Shift" stackId="a" fill={c.ink} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="eventHours" name="Event" stackId="a" fill={c.event} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* 12-Month Trend */}
          <section className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[13px] text-ink-3">Monthly trend</h2>
                <p className="text-[11px] text-ink-3/80 mt-0.5">Tap a point to open that month</p>
              </div>
              <div className="flex p-1 rounded-full bg-sunken" role="tablist" aria-label="Trend metric">
                {(['earnings', 'hours'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={trendMetric === m}
                    onClick={() => setTrendMetric(m)}
                    className={`h-8 px-3.5 rounded-full text-xs font-medium transition-colors ${
                      trendMetric === m ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink'
                    }`}
                  >
                    {m === 'earnings' ? 'Earnings' : 'Hours'}
                  </button>
                ))}
              </div>
            </div>
            <p className="sr-only">{trendSummaryText}</p>

            <div className="h-48 w-full mt-4" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={monthlyTrendData}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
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
                  <CartesianGrid vertical={false} stroke={c.line} />
                  <XAxis dataKey="monthLabel" tick={axisTick} tickLine={false} axisLine={false} />
                  <YAxis tick={axisTick} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ stroke: c.line }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload as MonthlyTrendData;
                        return (
                          <TooltipCard>
                            <p className="font-medium text-ink">{data.monthLabel}</p>
                            <p className="num text-ink-2">{data.hours}h</p>
                            <p className="num text-ink">{formatCurrency(data.earnings)}</p>
                            <p className="text-[10px] text-ink-3 pt-1">Tap to view month</p>
                          </TooltipCard>
                        );
                      }
                      return null;
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey={trendMetric === 'earnings' ? 'earnings' : 'hours'}
                    stroke={c.ink}
                    strokeWidth={2}
                    dot={(props: { cx?: number; cy?: number; payload?: MonthlyTrendData; index?: number }) => {
                      const isCurrent = props.payload?.monthKey === currentMonth;
                      return (
                        <circle
                          key={`dot-${props.index}`}
                          cx={props.cx}
                          cy={props.cy}
                          r={isCurrent ? 5 : 3}
                          fill={isCurrent ? c.accent : c.surface}
                          stroke={isCurrent ? c.accent : c.ink}
                          strokeWidth={2}
                        />
                      );
                    }}
                    activeDot={{ r: 6, fill: c.ink, stroke: c.surface, strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {totalHours === 0 && (
            <p className="flex items-center justify-center gap-2 text-sm text-ink-3">
              <Icon name="insights" size={16} />
              No hours logged in {format(parseISO(`${currentMonth}-01`), 'MMMM')} yet.
            </p>
          )}
        </>
      )}
    </div>
  );
};
