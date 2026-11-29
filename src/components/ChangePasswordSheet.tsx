import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Sheet } from './Sheet';
import { useToast } from './Toast';

const MIN_LENGTH = 8;

interface ChangePasswordSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Lets the signed-in user replace the password the owner set for them. No email involved. */
export const ChangePasswordSheet: React.FC<ChangePasswordSheetProps> = ({ isOpen, onClose }) => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setConfirm('');
      setError(null);
    }
  }, [isOpen]);

  const tooShort = password.length > 0 && password.length < MIN_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSave = password.length >= MIN_LENGTH && confirm === password && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) {
        const msg = err.message.toLowerCase();
        if (msg.includes('different from the old')) setError('That is already your password. Choose a new one.');
        else if (msg.includes('weak') || msg.includes('at least')) setError('Choose a stronger password.');
        else setError("Couldn't change the password. Please try again.");
        return;
      }
      showToast('Password changed', 'success');
      onClose();
    } catch {
      setError("Can't reach the server. Try again in a minute.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Change password"
      subtitle="You'll use it next time you sign in"
      footer={
        <button type="button" onClick={() => void save()} disabled={!canSave} className="btn-primary btn-lg w-full">
          {saving ? 'Saving…' : 'Save password'}
        </button>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {/* Hidden username helps password managers save the new password correctly */}
        <input type="text" autoComplete="username" className="hidden" tabIndex={-1} aria-hidden="true" readOnly />
        <div>
          <label htmlFor="new-password" className="label">
            New password
          </label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input"
            aria-describedby="new-password-hint"
          />
          <p id="new-password-hint" className={`hint ${tooShort ? '!text-danger' : ''}`}>
            At least {MIN_LENGTH} characters.
          </p>
        </div>
        <div>
          <label htmlFor="confirm-password" className="label">
            Confirm new password
          </label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="input"
          />
          {mismatch && <p className="hint !text-danger">Passwords don&apos;t match.</p>}
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Sheet>
  );
};
