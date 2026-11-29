import React from 'react';

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  comparison?: {
    diffPercent: number;
    prevMonthLabel: string;
  } | null;
  highlight?: boolean;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  comparison,
  highlight = false,
}) => {
  return (
    <div
      className={`p-4 rounded-2xl border transition-all ${
        highlight
          ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/80'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      } shadow-sm`}
    >
      <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
        {title}
      </p>
      <p className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tracking-tight">
        {value}
      </p>

      {comparison && (
        <div className="flex items-center gap-1 mt-1 text-xs">
          {comparison.diffPercent > 0 ? (
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              ▲ {comparison.diffPercent}%
            </span>
          ) : comparison.diffPercent < 0 ? (
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              ▼ {Math.abs(comparison.diffPercent)}%
            </span>
          ) : (
            <span className="text-slate-400">0%</span>
          )}
          <span className="text-slate-500 dark:text-slate-400 font-normal">
            vs {comparison.prevMonthLabel}
          </span>
        </div>
      )}

      {subtitle && !comparison && (
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{subtitle}</p>
      )}
    </div>
  );
};
