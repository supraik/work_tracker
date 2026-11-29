import React from 'react';
import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from './Icon';

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Today', icon: 'today' },
  { to: '/history', label: 'History', icon: 'history' },
  { to: '/report', label: 'Report', icon: 'report' },
  { to: '/dashboard', label: 'Insights', icon: 'insights' },
];

/** Floating dock. The active tab expands into an ink pill with its label. */
export const BottomNav: React.FC = () => (
  <nav
    aria-label="Main"
    className="fixed bottom-0 inset-x-0 z-40 flex justify-center px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pointer-events-none"
  >
    <div className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-full bg-surface/85 backdrop-blur-xl border border-line shadow-dock">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          aria-label={item.label}
          className={({ isActive }) =>
            `flex items-center justify-center gap-2 h-12 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 ${
              isActive ? 'bg-ink text-canvas px-5' : 'text-ink-3 hover:text-ink w-12'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon name={item.icon} size={21} strokeWidth={isActive ? 1.8 : 1.6} />
              {isActive && <span className="text-sm font-medium animate-fade-in">{item.label}</span>}
            </>
          )}
        </NavLink>
      ))}
    </div>
  </nav>
);
