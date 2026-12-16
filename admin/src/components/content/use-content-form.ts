"use client";

import { useCallback, useEffect, useState, useTransition } from "react";

import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import type { ActionError } from "@/lib/action-result";
import { CONTENT_LANGS, type ContentLang } from "@/lib/content/languages";
import { goToSignIn } from "@/lib/use-server-form";

/** The language a field belongs to (`title.ar` → "ar"), or null. */
export function langOfField(field: string): ContentLang | null {
  const lang = field.split(".").pop() ?? "";
  return (CONTENT_LANGS as readonly string[]).includes(lang) ? (lang as ContentLang) : null;
}

/**
 * Errors for the content forms, which keep their values in state (language tabs and the editor are
 * not plain inputs): every problem is shown at once, the first one's language tab opens and focus
 * moves to it. Server answers use the same field names.
 */
export function useContentForm(idBase: string, order: string[], openLang: (lang: ContentLang) => void) {
  const { t, locale } = useI18n();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [pending, startTransition] = useTransition();

  const fieldId = useCallback((field: string) => `${idBase}-${field.replace(/\./g, "-")}`, [idBase]);

  const focusField = useCallback(
    (field: string) => {
      let tries = 0;
      const attempt = () => {
        const element =
          document.getElementById(fieldId(field)) ??
          document.querySelector<HTMLElement>(`[name="${idBase}-${field}"]:checked, [name="${idBase}-${field}"]`);
        if (element) {
          element.focus();
          element.scrollIntoView({ block: "center" });
        } else if (tries++ < 10) window.setTimeout(attempt, 50);
      };
      window.setTimeout(attempt, 0);
    },
    [fieldId, idBase],
  );

  const show = useCallback(
    (fields: Record<string, string>) => {
      setErrors(fields);
      const first = order.find((field) => fields[field]) ?? Object.keys(fields)[0];
      if (!first) return;
      const lang = langOfField(first);
      if (lang) openLang(lang);
      focusField(first);
    },
    [focusField, openLang, order],
  );

  /** Browser check: message keys by field. True when there is nothing to fix. */
  const check = useCallback(
    (problems: Partial<Record<string, MessageKey>>) => {
      setProblem(null);
      const fields = Object.fromEntries(
        Object.entries(problems)
          .filter((entry): entry is [string, MessageKey] => Boolean(entry[1]))
          .map(([field, key]) => [field, t(key)]),
      );
      if (Object.keys(fields).length === 0) {
        setErrors({});
        return true;
      }
      show(fields);
      return false;
    },
    [show, t],
  );

  /** A failed Server Action. */
  const fail = useCallback(
    (error: ActionError) => {
      if (error.kind === "signedOut") {
        goToSignIn(locale);
        return;
      }
      if (error.kind === "fields") {
        const known = Object.fromEntries(Object.entries(error.fields).filter(([field]) => order.includes(field)));
        const unknown = Object.entries(error.fields).filter(([field]) => !order.includes(field));
        if (Object.keys(known).length > 0) show(known);
        if (unknown.length > 0) setProblem({ kind: "message", message: unknown.map(([, message]) => message).join(" ") });
        return;
      }
      setProblem(error);
    },
    [locale, order, show],
  );

  const clear = useCallback((field: string) => {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }, []);

  return { errors, problem, setProblem, pending, startTransition, check, fail, clear, fieldId, count: Object.keys(errors).length };
}

/** Asks the browser to warn before leaving the page while there are changes that are not saved. */
export function useLeaveWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}
