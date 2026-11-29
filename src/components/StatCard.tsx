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

export const StatCard: React.FC<StatCardProps> = ({ title, value, subtitle, comparison, highlight = false }) => (
  <div className={`rounded-card p-4 ${highlight ? 'bg-ink text-canvas' : 'card'}`}>
    <p className={`text-[13px] ${highlight ? 'text-canvas/60' : 'text-ink-3'}`}>{title}</p>
    <p className="num text-[22px] font-medium mt-2 leading-none">{value}</p>

    {comparison ? (
      <p className={`text-xs mt-2 ${highlight ? 'text-canvas/60' : 'text-ink-3'}`}>
        <span
          className={`num font-medium ${
            comparison.diffPercent > 0
              ? highlight ? 'text-canvas' : 'text-positive'
              : comparison.diffPercent < 0
                ? highlight ? 'text-canvas' : 'text-danger'
                : ''
          }`}
        >
          {comparison.diffPercent > 0 ? '↑' : comparison.diffPercent < 0 ? '↓' : ''}
          {Math.abs(comparison.diffPercent)}%
        </span>{' '}
        vs {comparison.prevMonthLabel}
      </p>
    ) : (
      subtitle && <p className={`text-xs mt-2 ${highlight ? 'text-canvas/60' : 'text-ink-3'}`}>{subtitle}</p>
    )}
  </div>
);
