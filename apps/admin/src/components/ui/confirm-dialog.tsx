"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  /** `typed` is the value of the optional `typedField` (for example the email the admin must type to confirm). */
  onConfirm: (reason: string, totp?: string, typed?: string) => Promise<void> | void;
  level?: 1 | 2 | 3;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  confirmTone?: "danger" | "primary";
  reasonRequired?: boolean;
  reasonPlaceholder?: string;
  stepUp?: boolean; // Set true or level === 3 for 6-digit TOTP
  loading?: boolean;
  error?: string | null;
  /** An extra required text field, used for "type the email to confirm" on irreversible actions. */
  typedField?: { label: string; placeholder?: string };
}

function ConfirmDialogInner({
  onClose,
  onConfirm,
  level = 2,
  title,
  description,
  confirmLabel = "Confirm",
  confirmTone = "danger",
  reasonRequired = true,
  reasonPlaceholder = "Reason (required, saved to audit log)",
  stepUp = false,
  loading = false,
  error = null,
  typedField,
}: Omit<ConfirmDialogProps, "open">) {
  const [reason, setReason] = useState("");
  const [totp, setTotp] = useState("");
  const [typed, setTyped] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const isLevel3 = level === 3 || stepUp;

  // Validation: Reason required for level 2 & 3; TOTP required for level 3 (must be 6 digits)
  const isReasonValid = !reasonRequired || reason.trim().length > 0;
  const isTotpValid = !isLevel3 || /^\d{6}$/.test(totp.trim());
  const isTypedValid = !typedField || typed.trim().length > 0;
  const canConfirm = isReasonValid && isTotpValid && isTypedValid && !loading && !isSubmitting;

  useEffect(() => {
    triggerRef.current = document.activeElement as HTMLElement;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading && !isSubmitting) {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    // Focus first input
    const timer = setTimeout(() => {
      if (dialogRef.current) {
        const input = dialogRef.current.querySelector<HTMLInputElement | HTMLTextAreaElement>(
          "input, textarea"
        );
        if (input) input.focus();
      }
    }, 50);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
      clearTimeout(timer);
      if (triggerRef.current && typeof triggerRef.current.focus === "function") {
        triggerRef.current.focus();
      }
    };
  }, [onClose, loading, isSubmitting]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirm) return;
    try {
      setIsSubmitting(true);
      await onConfirm(reason.trim(), isLevel3 ? totp.trim() : undefined, typedField ? typed.trim() : undefined);
    } catch {
      // error handled by caller
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmBtnStyles =
    confirmTone === "danger"
      ? "bg-[#140A09] border-[#4A2421] text-[#FF9A92] hover:bg-[#200D0C] hover:border-[#632E2A]"
      : "bg-accent text-black hover:bg-accent-hover";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading && !isSubmitting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className={`w-full max-w-[460px] bg-surface-0 border rounded-[10px] p-5 shadow-2xl flex flex-col gap-4 ${
          isLevel3 ? "border-[#43211E]" : "border-border-card"
        }`}
      >
        <div className="flex flex-col gap-1.5">
          <h2
            id="confirm-dialog-title"
            className="m-0 text-base font-semibold text-text-primary tracking-[-0.01em]"
          >
            {title}
          </h2>
          {description ? (
            <div className="text-[12.5px] text-text-secondary leading-relaxed">
              {description}
            </div>
          ) : null}
        </div>

        {error ? (
          <div
            role="alert"
            className="p-2.5 rounded-md border border-danger/40 bg-[#150A09] text-danger text-xs leading-relaxed"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="confirm-dialog-reason"
              className="text-xs text-text-secondary font-medium"
            >
              Reason {reasonRequired ? "(required, saved to the audit log)" : "(optional)"}
            </label>
            <input
              id="confirm-dialog-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              disabled={loading || isSubmitting}
              className="w-full min-h-[34px] px-2.5 rounded-md bg-[#0A0A0A] border border-border text-sm text-text-primary placeholder:text-text-placeholder focus-visible:outline-2 focus-visible:outline-accent"
              required={reasonRequired}
            />
          </div>

          {typedField ? (
            <div className="flex flex-col gap-1">
              <label htmlFor="confirm-dialog-typed" className="text-xs text-text-secondary font-medium">
                {typedField.label}
              </label>
              <input
                id="confirm-dialog-typed"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={typedField.placeholder}
                disabled={loading || isSubmitting}
                className="w-full min-h-[34px] px-2.5 rounded-md bg-[#0A0A0A] border border-border text-sm text-text-primary placeholder:text-text-placeholder focus-visible:outline-2 focus-visible:outline-accent"
                required
              />
            </div>
          ) : null}

          {isLevel3 ? (
            <div className="flex flex-col gap-1">
              <label
                htmlFor="confirm-dialog-totp"
                className="text-xs text-text-secondary font-medium"
              >
                6-digit authenticator code (step-up)
              </label>
              <input
                id="confirm-dialog-totp"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={totp}
                onChange={(e) => setTotp(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
                disabled={loading || isSubmitting}
                className="w-36 min-h-[34px] px-2.5 rounded-md bg-[#0A0A0A] border border-border text-sm font-mono tracking-[0.2em] text-text-primary placeholder:text-text-placeholder focus-visible:outline-2 focus-visible:outline-accent"
                required
              />
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading || isSubmitting}
              className="min-h-[32px] px-3 rounded-md text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-1 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canConfirm}
              className={`min-h-[32px] px-3.5 rounded-md text-xs font-medium border transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${confirmBtnStyles}`}
            >
              {loading || isSubmitting ? (
                <>
                  <span className="inline-block w-3 h-3 rounded-full border-2 border-current border-t-transparent animate-spin" />
                  <span>Processing…</span>
                </>
              ) : (
                confirmLabel
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, ...props }: ConfirmDialogProps) {
  if (!open) return null;
  return <ConfirmDialogInner {...props} />;
}
