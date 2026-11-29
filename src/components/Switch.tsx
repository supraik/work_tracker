import React from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  id?: string;
}

/** Accessible toggle switch. Ink track when on. */
export const Switch: React.FC<SwitchProps> = ({ checked, onChange, label, id }) => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex shrink-0 w-12 h-7 rounded-full transition-colors duration-200 ${
      checked ? 'bg-ink' : 'bg-line'
    }`}
  >
    <span
      aria-hidden="true"
      className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-surface shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);
