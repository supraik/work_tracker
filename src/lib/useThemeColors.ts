import { useEffect, useState } from 'react';

const TOKENS = ['ink', 'ink-2', 'ink-3', 'line', 'surface', 'sunken', 'accent', 'event'] as const;
export type ThemeColors = Record<(typeof TOKENS)[number], string>;

function read(): ThemeColors {
  const style = getComputedStyle(document.documentElement);
  const out = {} as ThemeColors;
  for (const t of TOKENS) {
    const v = style.getPropertyValue(`--${t}`).trim();
    out[t] = v ? `rgb(${v})` : '#888';
  }
  return out;
}

/** Resolved design-token colours for SVG libraries (e.g. Recharts) that can't use CSS vars.
 *  Updates when the system light/dark preference changes. */
export function useThemeColors(): ThemeColors {
  const [colors, setColors] = useState<ThemeColors>(read);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setColors(read());
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return colors;
}
