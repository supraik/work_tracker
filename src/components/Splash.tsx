import React from 'react';
import { BrandMark } from './Icon';

interface SplashProps {
  message?: string;
  action?: React.ReactNode;
}

/** Full-screen splash. Matches the inline splash in index.html for a seamless hand-off. */
export const Splash: React.FC<SplashProps> = ({ message, action }) => (
  <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-6 bg-canvas px-8 text-center">
    <BrandMark className={action ? '' : 'animate-soft-pulse'} />
    {message && <p className="text-sm text-ink-2 max-w-xs leading-relaxed animate-fade-in">{message}</p>}
    {action}
  </div>
);
