import React from 'react';
import { addMonths, subMonths, parseISO, format } from 'date-fns';
import { todayIST } from '../lib/time';
import { Icon } from './Icon';

interface MonthPickerProps {
  currentMonth: string; // 'YYYY-MM'
  onChange: (monthStr: string) => void;
  maxMonth?: string; // defaults to today's month
}

/** Large editorial month header with quiet previous/next controls. */
export const MonthPicker: React.FC<MonthPickerProps> = ({ currentMonth, onChange, maxMonth = todayIST().slice(0, 7) }) => {
  const currentDate = parseISO(`${currentMonth}-01`);
  const isAtMax = currentMonth >= maxMonth;
  const showYear = currentMonth.slice(0, 4) !== todayIST().slice(0, 4);

  return (
    <div className="flex items-center justify-between gap-2">
      <h1 className="page-title" aria-live="polite">
        {format(currentDate, 'MMMM')}
        {showYear && <span className="text-ink-3"> {format(currentDate, 'yyyy')}</span>}
      </h1>
      <div className="flex items-center gap-1 -mr-2">
        <button
          type="button"
          onClick={() => onChange(format(subMonths(currentDate, 1), 'yyyy-MM'))}
          aria-label="Previous month"
          className="icon-btn"
        >
          <Icon name="chevronLeft" size={20} />
        </button>
        <button
          type="button"
          onClick={() => !isAtMax && onChange(format(addMonths(currentDate, 1), 'yyyy-MM'))}
          disabled={isAtMax}
          aria-label="Next month"
          className="icon-btn"
        >
          <Icon name="chevronRight" size={20} />
        </button>
      </div>
    </div>
  );
};
