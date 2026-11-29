import React from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { Icon } from './Icon';
import { useOnline } from '../lib/useOnline';

export const Layout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isSettings = location.pathname === '/settings';
  const online = useOnline();

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink">
      <div className="w-full max-w-xl mx-auto min-h-[100dvh] flex flex-col pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
        <header className="sticky top-0 z-30 bg-canvas/80 backdrop-blur-xl pt-safe">
          <div className="px-5 h-14 flex items-center justify-between">
            <Link to="/" className="flex items-center min-h-[44px]" aria-label="Hours — home">
              <span className="font-display italic text-[26px] leading-none tracking-tight">Hours</span>
              <span className="w-1.5 h-1.5 rounded-full bg-accent ml-0.5 mt-2.5" aria-hidden="true" />
            </Link>

            {isSettings ? (
              <button
                type="button"
                onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
                className="btn-ghost h-10 px-4 -mr-2 text-ink font-medium"
              >
                Done
              </button>
            ) : (
              <Link to="/settings" aria-label="Settings" className="icon-btn -mr-2">
                <Icon name="settings" size={21} />
              </Link>
            )}
          </div>
          {!online && (
            <div role="status" className="mx-5 mb-2 flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-warn-soft text-warn text-[13px] font-medium animate-fade-in">
              <Icon name="wifiOff" size={16} />
              You&apos;re offline. Changes can&apos;t be saved right now.
            </div>
          )}
        </header>

        <main key={location.pathname} className="flex-1 w-full animate-fade-in">
          <Outlet />
        </main>

        <BottomNav />
      </div>
    </div>
  );
};
