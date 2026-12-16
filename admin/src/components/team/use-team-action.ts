"use client";

import { useCallback, useState, useTransition } from "react";

import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { errorText, type ActionResult } from "@/lib/action-result";
import { goToSignIn } from "@/lib/use-server-form";

/**
 * Runs a one-click Server Action (turn on, turn off, delete …): success shows the action's
 * message as a toast, a failure shows the server's words (or Try again advice) as an error toast,
 * and an ended session opens sign-in. `busy` is the id of the thing being changed.
 */
export function useTeamAction() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);

  const run = useCallback(
    <T>(
      key: string,
      action: () => Promise<ActionResult<T>>,
      onDone?: (result: Extract<ActionResult<T>, { ok: true }>) => void,
      onFail?: () => void,
    ) => {
      setBusy(key);
      startTransition(async () => {
        const result = await action();
        setBusy(null);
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
        onFail?.();
      });
    },
    [locale, t, toast],
  );

  return { run, pending, busy: pending ? busy : null };
}
