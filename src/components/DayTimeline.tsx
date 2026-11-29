import React from 'react';
import type { Entry } from '../lib/types';

interface DayTimelineProps {
  entries: Entry[];
  /** Current IST time as minutes since midnight. */
  nowMinutes: number;
}

const toMin = (t: string) => {
  const [h, m] = t.split(':');
  return parseInt(h, 10) * 60 + parseInt(m, 10);
};

/** A 24-hour track showing today's shifts as segments and a "now" marker. */
export const DayTimeline: React.FC<DayTimelineProps> = ({ entries, nowMinutes }) => {
  const segments = entries
    .filter((e) => e.type === 'shift' && e.in_time)
    .map((e) => {
      const start = toMin(e.in_time!);
      const open = !e.out_time;
      let end = open ? nowMinutes : toMin(e.out_time!);
      if (end < start) end = 1440; // overnight: clip at midnight
      return { id: e.id, start, end: Math.max(end, start + 4), open };
    });

  const pct = (m: number) => `${(Math.min(Math.max(m, 0), 1440) / 1440) * 100}%`;
  const total = entries.filter((e) => e.type === 'shift').length;

  return (
    <div role="img" aria-label={`Timeline of today: ${total} shift${total === 1 ? '' : 's'}`}>
      <div className="relative h-2.5 rounded-full bg-sunken overflow-hidden">
        {segments.map((s) => (
          <span
            key={s.id}
            className={`absolute inset-y-0 rounded-full ${s.open ? 'bg-accent' : 'bg-ink'}`}
            style={{ left: pct(s.start), width: `calc(${pct(s.end)} - ${pct(s.start)})` }}
          />
        ))}
      </div>
      <div className="relative h-5 mt-1.5">
        <span
          className="absolute top-0 -translate-x-1/2 w-px h-2 bg-accent"
          style={{ left: pct(nowMinutes) }}
          aria-hidden="true"
        />
        {[0, 6, 12, 18, 24].map((h) => (
          <span
            key={h}
            className={`absolute top-1.5 num text-[10px] text-ink-3 ${h === 0 ? '' : h === 24 ? '-translate-x-full' : '-translate-x-1/2'}`}
            style={{ left: `${(h / 24) * 100}%` }}
          >
            {String(h).padStart(2, '0')}
          </span>
        ))}
      </div>
    </div>
  );
};
