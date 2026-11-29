import React, { useEffect, useState } from 'react';
import { Splash } from './Splash';

interface LoadingSpinnerProps {
  message?: string;
  fullScreen?: boolean;
}

/** Quiet inline loader. Appears only after 200ms so fast loads never flash. */
export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ message, fullScreen = false }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 200);
    return () => clearTimeout(t);
  }, []);

  if (fullScreen) return <Splash message={message} />;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center py-20 gap-4 transition-opacity duration-300 ${visible ? 'opacity-100' : 'opacity-0'}`}
    >
      <div className="flex gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="w-1.5 h-1.5 rounded-full bg-ink-3 animate-breathe" style={{ animationDelay: `${i * 180}ms` }} />
        ))}
      </div>
      <span className="text-sm text-ink-3">{message ?? 'Loading'}</span>
    </div>
  );
};

/** Skeleton block for content placeholders. */
export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`bg-sunken rounded-2xl animate-breathe ${className}`} aria-hidden="true" />
);
