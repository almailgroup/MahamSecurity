"use client";

import { useCallback, useTransition } from "react";

import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { errorText, type ActionResult } from "@/lib/action-result";
import { goToSignIn } from "@/lib/use-server-form";

/**
 * Runs a one-click Server Action (turn on, turn off, delete …). Success shows the server's message
 * as a toast; a failure shows the server's words (or the "try again" advice) as an error toast and
 * never a success; an ended session opens sign-in.
 */
export function useAreaAction() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  const run = useCallback(
    <T>(action: () => Promise<ActionResult<T>>, onDone?: (result: Extract<ActionResult<T>, { ok: true }>) => void) => {
      startTransition(async () => {
        const result = await action();
        if (result.ok) {
          if (result.message) toast.success(result.message);
          onDone?.(result);
          return;
        }
        if (result.error.kind === "signedOut") {
          goToSignIn(locale);
          return;
        }
        toast.error(errorText(result.error, t));
      });
    },
    [locale, t, toast],
  );

  return { run, pending };
}
