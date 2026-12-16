"use client";

import { useCallback, useRef, useState, useTransition, type FormEvent } from "react";
import type { z } from "zod";

import { useI18n } from "@/i18n/client";
import type { ActionError } from "@/lib/action-result";
import { focusFirstInvalid, useFormCheck, type FieldErrors } from "@/lib/form-check";

/** Any Server Action answer: success, or a failure in the one error shape. */
export type AnyResult = { ok: true } | { ok: false; error: ActionError };

/** Opens sign-in with "Your session has ended" and a way back to this page. */
export function goToSignIn(locale: string) {
  const here = `${window.location.pathname}${window.location.search}`;
  // A full page load on purpose: the proxy then sees the cleared session and nothing stale stays.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/${locale}/login?reason=ended&next=${encodeURIComponent(here)}`);
}

/**
 * A form that is checked in the browser (FormCheck: all problems shown, focus on the first) and
 * then sent to a Server Action. One error mapping for every form:
 * - 422 field messages → under the fields, focus on the first;
 * - session over → sign-in with "Your session has ended";
 * - no connection or server error → a message with Try again (`problem.kind === "network"`);
 * - permission (406) and other server messages → a message above the button.
 */
export function useServerForm<S extends z.ZodType>(schema: S) {
  const { t, locale } = useI18n();
  const check = useFormCheck(schema);
  const [serverFields, setServerFields] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement | null>(null);

  const fieldError = useCallback(
    (name: string): string | undefined => {
      if (serverFields[name]) return serverFields[name];
      const key = check.error(name);
      return key ? t(key) : undefined;
    },
    [serverFields, check, t],
  );

  /** Shows a failed result in the right place. */
  const showFailure = useCallback(
    (error: ActionError) => {
      if (error.kind === "signedOut") {
        goToSignIn(locale);
        return;
      }
      if (error.kind === "fields") {
        setServerFields(error.fields);
        const form = formRef.current;
        if (form) {
          const keys = Object.fromEntries(Object.keys(error.fields).map((name) => [name, "errors.checkFields"]));
          requestAnimationFrame(() => focusFirstInvalid(form, keys as FieldErrors));
        }
        // Fields the form does not have (the server named another one) still need to be seen.
        const unknown = Object.entries(error.fields).filter(
          ([name]) => !formRef.current?.elements.namedItem(name),
        );
        if (unknown.length > 0) setProblem({ kind: "message", message: unknown.map(([, text]) => text).join(" ") });
        return;
      }
      setProblem(error);
    },
    [locale],
  );

  /**
   * `onSubmit={form.submit(action, onDone)}`. `action` gets the checked values; `onDone` runs on
   * success. A Server Action that redirects never comes back here.
   */
  const submit = useCallback(
    <R extends AnyResult>(
      action: (values: z.infer<S>) => Promise<R | undefined | void>,
      onDone?: (result: Extract<R, { ok: true }>, form: HTMLFormElement) => void,
    ) =>
      (event: FormEvent<HTMLFormElement>) => {
        formRef.current = event.currentTarget;
        setProblem(null);
        setServerFields({});
        return check.handleSubmit((values, form) => {
          startTransition(async () => {
            const result = await action(values);
            if (!result) return;
            if (result.ok) onDone?.(result as Extract<R, { ok: true }>, form);
            else showFailure(result.error);
          });
        })(event);
      },
    [check, showFailure],
  );

  const handleChange = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      formRef.current = event.currentTarget;
      const name = (event.target as HTMLInputElement | null)?.name;
      if (name && serverFields[name]) {
        setServerFields((current) => {
          const next = { ...current };
          delete next[name];
          return next;
        });
      }
      check.handleChange(event);
    },
    [check, serverFields],
  );

  /** Sends the form again (the Try again button). */
  const retry = useCallback(() => formRef.current?.requestSubmit(), []);

  return {
    fieldError,
    submit,
    handleChange,
    pending,
    problem,
    setProblem,
    showFailure,
    retry,
    formRef,
  };
}
