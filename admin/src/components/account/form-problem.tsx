"use client";

import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useI18n } from "@/i18n/client";
import { errorText, type ActionError } from "@/lib/action-result";

/** The one way every form shows a failure that is not about a field. Network problems get Try again. */
export function FormProblem({
  problem,
  onRetry,
  retrying,
}: {
  problem: ActionError | null;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const { t } = useI18n();
  if (!problem || problem.kind === "fields" || problem.kind === "signedOut") return null;
  return (
    <Notice
      kind="error"
      action={
        problem.kind === "network" && onRetry ? (
          <Button variant="secondary" size="md" icon={RefreshCw} onClick={onRetry} busy={retrying}>
            {t("common.tryAgain")}
          </Button>
        ) : null
      }
    >
      {errorText(problem, t)}
    </Notice>
  );
}
