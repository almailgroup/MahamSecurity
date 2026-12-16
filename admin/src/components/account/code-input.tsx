"use client";

import { useState, type Ref } from "react";

import { TextField } from "@/components/ui/fields";
import { cleanCode } from "@/lib/codes";

/**
 * One large box for a 4- or 6-digit code: number keyboard on phones, the code from an SMS or
 * email offered by the phone, pasting allowed (spaces and other characters are dropped), and
 * `onComplete` as soon as the last digit is typed or a whole new code is pasted (the form sends itself).
 */
export function CodeInput({
  name = "code",
  length,
  label,
  help,
  error,
  onComplete,
  value: controlled,
  onValueChange,
  disabled,
  autoFocus,
  ref,
}: {
  name?: string;
  length: 4 | 6;
  label: string;
  help?: string;
  error?: string;
  onComplete?: (code: string) => void;
  /** Controlled use: the digits so far, and a callback with the cleaned digits. */
  value?: string;
  onValueChange?: (code: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  ref?: Ref<HTMLInputElement>;
}) {
  const [own, setOwn] = useState("");
  const value = controlled ?? own;
  return (
    <TextField
      ref={ref}
      name={name}
      label={label}
      help={help}
      error={error}
      value={value}
      disabled={disabled}
      autoFocus={autoFocus}
      onChange={(event) => {
        const next = cleanCode(event.target.value, length);
        // A new complete code sends itself: typed digit by digit, pasted, or pasted over an old one.
        const completed = next.length === length && next !== value;
        setOwn(next);
        onValueChange?.(next);
        if (completed) onComplete?.(next);
      }}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]*"
      maxLength={length * 2}
      dir="ltr"
      spellCheck={false}
      className="max-w-[20rem]"
      inputClassName="text-center font-mono text-title tracking-[0.5em] ps-[calc(1rem+0.5em)]"
    />
  );
}
