"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

import { Button } from "./button";
import { ButtonRow } from "./button-row";

export type ConfirmDialogProps = {
  open: boolean;
  /** A plain question that names the thing, e.g. "Delete Al Noor Security?" */
  title: string;
  /** One or two plain sentences about what will happen. */
  message: ReactNode;
  /** The red button's words, e.g. "Delete company". */
  confirmLabel: string;
  /** The safe choice's words, e.g. "Keep company". It comes first and has the focus. */
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  /**
   * Where the focus goes when the dialog closes. Defaults to the element that had the focus
   * when it opened; pass this when that element disappears (for example a menu item).
   */
  returnFocusTo?: RefObject<HTMLElement | null>;
};

/**
 * Asks before a destructive action. Only for destructive actions.
 * Native modal <dialog>: the rest of the page is inert, Escape cancels, focus returns afterwards.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  busy = false,
  returnFocusTo,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement as HTMLElement | null;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      cancelRef.current?.focus();
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      const target = returnFocusTo?.current ?? returnFocus.current;
      if (target?.isConnected) target.focus();
    }
  }, [open, returnFocusTo]);

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(event) => {
        // A click on the dimmed backdrop counts as the safe choice.
        if (event.target === ref.current && !busy) onCancel();
      }}
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-12 flex-none items-center justify-center rounded-pill bg-surface-muted text-danger-fg">
            <TriangleAlert aria-hidden="true" className="size-6" strokeWidth={2.25} />
          </span>
          <h2 id={titleId} className="pt-2 text-heading font-semibold text-fg">
            {title}
          </h2>
        </div>
        <div id={messageId} className="text-body text-fg">
          {message}
        </div>
        <ButtonRow stack="always">
          <Button ref={cancelRef} variant="secondary" size="lg" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant="danger" size="lg" onClick={onConfirm} busy={busy}>
            {confirmLabel}
          </Button>
        </ButtonRow>
      </div>
    </dialog>
  );
}
