import React, { useCallback, useRef, useState } from 'react';
import { Sheet } from './Sheet';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDestructive = false,
  onConfirm,
  onCancel,
}) => (
  <Sheet
    variant="dialog"
    isOpen={isOpen}
    onClose={onCancel}
    title={title}
    subtitle={message}
    footer={
      <>
        <button type="button" onClick={onCancel} className="btn-secondary flex-1">
          {cancelLabel}
        </button>
        <button type="button" onClick={onConfirm} className={`${isDestructive ? 'btn-danger' : 'btn-primary'} flex-1`}>
          {confirmLabel}
        </button>
      </>
    }
  >
    {null}
  </Sheet>
);

const CONFIRM_GUARD_MS = 350;

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => void;
}

/**
 * One reusable confirmation dialog per form. `ask()` opens it; the content is
 * kept while it animates closed so the text never blanks out. Confirming runs
 * `onConfirm`, which may itself `ask()` again to chain several warnings.
 */
export function useConfirm(): { ask: (req: ConfirmRequest) => void; dialog: React.ReactElement } {
  const [req, setReq] = useState<ConfirmRequest | null>(null);
  const [open, setOpen] = useState(false);
  // The request that may still be confirmed. Cleared on the first confirm/cancel so a
  // double tap can never run onConfirm twice (e.g. inserting a shift twice).
  const pending = useRef<ConfirmRequest | null>(null);
  // When a chained warning opens right after the previous one was confirmed, the
  // second tap of a double tap must not confirm it too: ignore confirms for a moment.
  const openedAt = useRef(0);

  const ask = useCallback((r: ConfirmRequest) => {
    pending.current = r;
    openedAt.current = performance.now();
    setReq(r);
    setOpen(true);
  }, []);

  const dialog = (
    <ConfirmDialog
      isOpen={open}
      title={req?.title ?? ''}
      message={req?.message ?? ''}
      confirmLabel={req?.confirmLabel}
      cancelLabel={req?.cancelLabel}
      isDestructive={req?.isDestructive}
      onConfirm={() => {
        const r = pending.current;
        if (!r || performance.now() - openedAt.current < CONFIRM_GUARD_MS) return;
        pending.current = null;
        setOpen(false);
        r.onConfirm();
      }}
      onCancel={() => {
        pending.current = null;
        setOpen(false);
      }}
    />
  );

  return { ask, dialog };
}
