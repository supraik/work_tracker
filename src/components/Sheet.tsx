import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  /** Sticky action area at the bottom of the sheet. */
  footer?: React.ReactNode;
  /** Centered dialog style instead of a bottom sheet (used for confirmations). */
  variant?: 'sheet' | 'dialog';
}

const EXIT_MS = 200;

/** Ids of open sheets, top-most last (for Escape handling). */
const openStack: string[] = [];
/** Number of mounted sheets holding the body scroll lock. */
let scrollLocks = 0;

/** Bottom sheet on phones, centred panel on larger screens. Animates in and out,
 *  closes on backdrop tap / Escape, and locks background scroll. */
export const Sheet: React.FC<SheetProps> = ({ isOpen, onClose, title, subtitle, children, footer, variant = 'sheet' }) => {
  const [mounted, setMounted] = useState(isOpen);
  const [closing, setClosing] = useState(false);
  const titleId = useId();
  const sheetId = useId();

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      setClosing(false);
    } else if (mounted) {
      setClosing(true);
      const t = setTimeout(() => {
        setMounted(false);
        setClosing(false);
      }, EXIT_MS);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Latest onClose without re-running effects (callers pass inline functions).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Escape closes only the top-most open sheet (a confirm over a form must not
  // also close the form and lose the user's input).
  useEffect(() => {
    if (!isOpen) return;
    openStack.push(sheetId);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openStack[openStack.length - 1] === sheetId) onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      const i = openStack.lastIndexOf(sheetId);
      if (i >= 0) openStack.splice(i, 1);
    };
  }, [isOpen, sheetId]);

  // Ref-counted scroll lock: nested sheets closing in any order always restore scrolling.
  useEffect(() => {
    if (!mounted) return;
    scrollLocks += 1;
    document.body.style.overflow = 'hidden';
    return () => {
      scrollLocks -= 1;
      if (scrollLocks === 0) document.body.style.overflow = '';
    };
  }, [mounted]);

  if (!mounted) return null;

  const isDialog = variant === 'dialog';

  // Portal to <body> so page-level animations/stacking contexts can never
  // trap the sheet underneath the floating nav dock.
  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex justify-center ${isDialog ? 'items-center p-6' : 'items-end sm:items-center sm:p-6'} ${
        closing ? 'pointer-events-none' : '' /* no taps while animating out (prevents double-submits) */
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className={`absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200 ${closing ? 'opacity-0' : 'animate-fade-in'}`}
        onClick={onClose}
      />
      <div
        className={`relative w-full bg-surface flex flex-col transition-all duration-200 ${
          isDialog
            ? `max-w-sm rounded-[28px] p-6 ${closing ? 'opacity-0 scale-95' : 'animate-pop'}`
            : `max-w-lg max-h-[92dvh] rounded-t-[28px] sm:rounded-[28px] shadow-sheet ${
                closing ? 'translate-y-full sm:translate-y-4 sm:opacity-0' : 'animate-sheet-up sm:animate-slide-up'
              }`
        }`}
      >
        {isDialog ? (
          <>
            <h2 id={titleId} className="text-lg font-semibold text-ink">
              {title}
            </h2>
            {subtitle && <div className="text-sm text-ink-2 mt-2 leading-relaxed">{subtitle}</div>}
            {children}
            {footer && <div className="mt-6 flex gap-3">{footer}</div>}
          </>
        ) : (
          <>
            <div className="sm:hidden flex justify-center pt-2.5 pb-1" aria-hidden="true">
              <span className="w-9 h-1 rounded-full bg-line" />
            </div>
            <div className="flex items-start justify-between gap-4 px-6 pt-3 sm:pt-6 pb-2">
              <div className="min-w-0">
                <h2 id={titleId} className="font-display text-[28px] leading-tight text-ink">
                  {title}
                </h2>
                {subtitle && <div className="text-sm text-ink-3 mt-0.5">{subtitle}</div>}
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="icon-btn -mr-2 -mt-1">
                <Icon name="close" size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 pt-2 pb-4 overscroll-contain">{children}</div>
            {footer && (
              <div className="px-6 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-line bg-surface rounded-b-[28px] flex gap-3">
                {footer}
              </div>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
};
