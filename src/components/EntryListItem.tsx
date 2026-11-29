import React from 'react';
import type { Entry } from '../lib/types';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { formatTimeDisplay } from '../lib/time';
import { checkIsOvernight } from '../lib/calc';

interface EntryListItemProps {
  entry: Entry;
  onSelect?: (entry: Entry) => void;
  showDate?: boolean;
}

export const EntryListItem: React.FC<EntryListItemProps> = ({
  entry,
  onSelect,
  showDate = false,
}) => {
  const isShift = entry.type === 'shift';
  const isOpen = isShift && !entry.out_time;
  const isOvernight = isShift && entry.in_time && entry.out_time ? checkIsOvernight(entry.in_time, entry.out_time) : false;

  return (
    <div
      onClick={() => onSelect && onSelect(entry)}
      className={`p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all ${
        onSelect ? 'cursor-pointer hover:border-emerald-500/50 hover:shadow-sm' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {showDate && (
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
              {entry.work_date}
            </p>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            {isShift ? (
              <>
                <span className="font-semibold text-sm text-slate-900 dark:text-white">
                  {formatTimeDisplay(entry.in_time)} – {isOpen ? 'Now' : formatTimeDisplay(entry.out_time, isOvernight)}
                </span>
                {isOpen ? (
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 animate-pulse">
                    In progress
                  </span>
                ) : (
                  entry.break_minutes > 0 && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      · {entry.break_minutes}m break
                    </span>
                  )
                )}
              </>
            ) : (
              <>
                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                  Event
                </span>
                <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                  {entry.event?.name || entry.notes || 'Special Event'}
                </span>
                {entry.is_override && (
                  <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-700 px-1 rounded">
                    Edited
                  </span>
                )}
              </>
            )}
          </div>

          {entry.notes && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
              {entry.notes}
            </p>
          )}
        </div>

        <div className="text-right shrink-0">
          {isOpen ? (
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">Running</span>
          ) : (
            <>
              <p className="font-bold text-sm text-slate-900 dark:text-white">
                {formatHoursDecimal(entry.hours)} hrs
              </p>
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(entry.amount)}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
