"use client";

import { useRef, useState } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/fields";

/** Same name, ignoring extra spaces and letter case. */
export function sameName(typed: string, name: string): boolean {
  const clean = (value: string) => value.replace(/\s+/g, " ").trim().toLocaleLowerCase();
  return clean(typed) !== "" && clean(typed) === clean(name);
}

/**
 * A delete confirmation for things with people or data under them: the person types the name
 * first. The red button is never greyed out; a wrong name gets a message under the field.
 */
export function TypedConfirmDialog({
  open,
  title,
  message,
  name,
  typeLabel,
  mismatch,
  confirmLabel,
  cancelLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  /** What must be typed. */
  name: string;
  typeLabel: string;
  mismatch: string;
  confirmLabel: string;
  cancelLabel: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | undefined>();
  const input = useRef<HTMLInputElement>(null);

  const close = () => {
    setTyped("");
    setError(undefined);
    onCancel();
  };

  return (
    <ConfirmDialog
      open={open}
      title={title}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      busy={busy}
      onCancel={close}
      onConfirm={() => {
        if (!sameName(typed, name)) {
          setError(mismatch);
          input.current?.focus();
          return;
        }
        onConfirm();
      }}
      message={
        <div className="flex flex-col gap-4 text-start">
          <p>{message}</p>
          <TextField
            ref={input}
            name="confirmName"
            label={typeLabel}
            value={typed}
            autoComplete="off"
            error={error}
            onChange={(event) => {
              setTyped(event.target.value);
              if (error) setError(undefined);
            }}
          />
        </div>
      }
    />
  );
}
