import React from 'react';
import { addMonths, subMonths, parseISO, format } from 'date-fns';
import { todayIST } from '../lib/time';

interface MonthPickerProps {
  currentMonth: string; // 'YYYY-MM'
  onChange: (monthStr: string) => void;
  maxMonth?: string; // defaults to today's month
}

export const MonthPicker: React.FC<MonthPickerProps> = ({
  currentMonth,
  onChange,
  maxMonth = todayIST().slice(0, 7),
}) => {
  const currentDate = parseISO(`${currentMonth}-01`);
  const isAtMax = currentMonth >= maxMonth;

  const handlePrev = () => {
    const prev = subMonths(currentDate, 1);
    onChange(format(prev, 'yyyy-MM'));
  };

  const handleNext = () => {
    if (isAtMax) return;
    const next = addMonths(currentDate, 1);
    onChange(format(next, 'yyyy-MM'));
  };

  return (
    <div className="flex items-center justify-between bg-white dark:bg-slate-900 rounded-2xl p-1.5 border border-slate-200 dark:border-slate-800 shadow-sm">
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Previous month"
        className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      <div className="text-center">
        <p className="text-base font-bold text-slate-900 dark:text-white">
          {format(currentDate, 'MMMM yyyy')}
        </p>
      </div>

      <button
        type="button"
        onClick={handleNext}
        disabled={isAtMax}
        aria-label="Next month"
        className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
  );
};
