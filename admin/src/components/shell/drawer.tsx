"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";

import { IconButton } from "../ui/button";

/**
 * Full-height menu drawer for narrow screens, at the logical start. A native modal <dialog>:
 * the page behind is inert (focus stays inside), Escape closes it, and focus goes back to the
 * Menu button afterwards.
 */
export function Drawer({
  open,
  onClose,
  returnFocusTo,
  label,
  closeLabel,
  header,
  children,
}: {
  open: boolean;
  onClose: () => void;
  returnFocusTo: RefObject<HTMLElement | null>;
  label: string;
  closeLabel: string;
  header: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      closeRef.current?.focus();
    } else if (!open && dialog.open) {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      returnFocusTo.current?.focus();
    }
  }, [open, returnFocusTo]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className="drawer nav-scope"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="flex h-full flex-col">
        <div className="flex min-h-topbar items-center justify-between gap-3 border-b border-outline px-4">
          {header}
          <IconButton ref={closeRef} icon={X} label={closeLabel} size="lg" onClick={onClose} />
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </dialog>
  );
}
