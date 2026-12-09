import { useCallback, useRef, useState, type FormEvent } from "react";
import type { z } from "zod";

import type { MessageKey } from "@/i18n/types";

/** Field name → message key of its first problem. */
export type FieldErrors = Partial<Record<string, MessageKey>>;

export type CheckResult<T> = { ok: true; data: T; errors: FieldErrors } | { ok: false; errors: FieldErrors };

/**
 * Runs a zod schema whose messages are dictionary keys and keeps the first problem of each field.
 * Pure, so it is easy to test.
 */
export function checkValues<S extends z.ZodType>(schema: S, values: unknown): CheckResult<z.infer<S>> {
  const result = schema.safeParse(values);
  if (result.success) return { ok: true, data: result.data, errors: {} };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "");
    if (field && !errors[field]) errors[field] = issue.message as MessageKey;
  }
  return { ok: false, errors };
}

/** Reads a form into a plain object. Unticked checkboxes become false, ticked ones true. */
export function readForm(form: HTMLFormElement): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const element of Array.from(form.elements)) {
    if (
      !(
        element instanceof HTMLInputElement ||
        element instanceof HTMLSelectElement ||
        element instanceof HTMLTextAreaElement
      )
    )
      continue;
    if (!element.name || element.disabled) continue;
    if (element instanceof HTMLInputElement && element.type === "checkbox") {
      values[element.name] = element.checked;
    } else if (element instanceof HTMLInputElement && element.type === "radio") {
      if (element.checked) values[element.name] = element.value;
      else if (!(element.name in values)) values[element.name] = "";
    } else {
      values[element.name] = element.value;
    }
  }
  return values;
}

/** Scrolls to the first field (in form order) that has a problem and puts the focus on it. */
export function focusFirstInvalid(form: HTMLFormElement, errors: FieldErrors): HTMLElement | null {
  const first = Array.from(form.elements).find(
    (element): element is HTMLElement =>
      element instanceof HTMLElement && "name" in element && Boolean(errors[(element as HTMLInputElement).name]),
  );
  if (!first) return null;
  const reduceMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  first.scrollIntoView?.({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
  first.focus({ preventScroll: true });
  return first;
}

/**
 * The FormCheck helper, like the mobile apps': on submit with problems it shows all of them,
 * scrolls to the first problem and focuses it. After the first try, problems update as the
 * person types. The Save button is never silently disabled.
 *
 *   const form = useFormCheck(schema);
 *   <form noValidate onSubmit={form.handleSubmit((data) => save(data))} onChange={form.handleChange}>
 *     <TextField name="email" error={form.error("email")} />
 */
export function useFormCheck<S extends z.ZodType>(schema: S) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const tried = useRef(false);

  const handleSubmit = useCallback(
    (onValid: (data: z.infer<S>, form: HTMLFormElement) => void | Promise<void>) =>
      (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        tried.current = true;
        const form = event.currentTarget;
        const result = checkValues(schema, readForm(form));
        setErrors(result.errors);
        if (!result.ok) {
          focusFirstInvalid(form, result.errors);
          return;
        }
        return onValid(result.data, form);
      },
    [schema],
  );

  /** Re-checks while the person fixes things, after the first submit. Focus is not moved. */
  const handleChange = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      if (!tried.current) return;
      setErrors(checkValues(schema, readForm(event.currentTarget)).errors);
    },
    [schema],
  );

  const error = useCallback((name: string): MessageKey | undefined => errors[name], [errors]);

  return { errors, error, handleSubmit, handleChange, errorCount: Object.keys(errors).length };
}
