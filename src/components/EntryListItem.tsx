import React from 'react';
import type { Entry } from '../lib/types';
import { formatCurrency, formatHoursDecimal } from '../lib/format';
import { formatTimeDisplay } from '../lib/time';
import { checkIsOvernight } from '../lib/calc';
import { Icon } from './Icon';

interface EntryListItemProps {
  entry: Entry;
  onSelect?: (entry: Entry) => void;
  showDate?: boolean;
}

/** A row inside a `.list` card. Times and figures use tabular mono numerals. */
export const EntryListItem: React.FC<EntryListItemProps> = ({ entry, onSelect, showDate = false }) => {
  const isShift = entry.type === 'shift';
  const isOpen = isShift && !entry.out_time;
  const isOvernight = isShift && entry.in_time && entry.out_time ? checkIsOvernight(entry.in_time, entry.out_time) : false;
  const Tag = onSelect ? 'button' : 'div';

  return (
    <Tag
      {...(onSelect ? { type: 'button' as const, onClick: () => onSelect(entry) } : {})}
      className={`w-full text-left flex items-center gap-3.5 px-4 py-3.5 min-h-[64px] ${
        onSelect ? 'hover:bg-sunken/60 active:bg-sunken transition-colors' : ''
      }`}
    >
      <span
        aria-hidden="true"
        className={`w-1 self-stretch rounded-full ${isOpen ? 'bg-accent animate-breathe' : isShift ? 'bg-ink/80' : 'bg-event'}`}
      />

      <div className="flex-1 min-w-0">
        {showDate && <p className="text-xs text-ink-3 mb-0.5">{entry.work_date}</p>}
        {isShift ? (
          <p className="num text-[15px] text-ink">
            {formatTimeDisplay(entry.in_time)}
            <span className="text-ink-3"> – </span>
            {isOpen ? <span className="text-accent font-sans font-medium">now</span> : formatTimeDisplay(entry.out_time, isOvernight)}
          </p>
        ) : (
          <p className="text-[15px] text-ink truncate font-medium">{entry.event?.name || 'Event'}</p>
        )}
        <p className="text-xs text-ink-3 mt-0.5 truncate">
          {isOpen
            ? 'In progress'
            : isShift
              ? entry.break_minutes > 0
                ? `${entry.break_minutes} min break`
                : 'No break'
              : entry.is_override
                ? 'Event · hours edited'
                : 'Event · fixed hours'}
          {entry.notes ? ` · ${entry.notes}` : ''}
        </p>
      </div>

      {!isOpen && (
        <div className="text-right shrink-0">
          <p className="num text-[15px] text-ink">{formatHoursDecimal(entry.hours)}h</p>
          <p className="num text-xs text-ink-3 mt-0.5">{formatCurrency(entry.amount)}</p>
        </div>
      )}
      {onSelect && <Icon name="chevronRight" size={16} className="text-ink-3/60 -mr-1" />}
    </Tag>
  );
};
