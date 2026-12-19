"use client";

import { Download } from "lucide-react";
import { useState, useTransition } from "react";

import { saveDownloadedFile } from "@/components/comms/save-file";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { AccountFilters } from "@/lib/accounts/accounts";
import { errorText } from "@/lib/action-result";
import { goToSignIn } from "@/lib/use-server-form";
import { downloadAccounts } from "@/server/actions/accounts";

/** "Download list": the list as filtered now, as a CSV file the server makes (at most 5,000 rows). */
export function DownloadAccounts({ filters }: { filters: Pick<AccountFilters, "search" | "type" | "status" | "company"> }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  const run = () => {
    setBusy(true);
    startTransition(async () => {
      const result = await downloadAccounts(filters);
      setBusy(false);
      if (result.ok) {
        saveDownloadedFile(result.data);
        toast.success(t("accounts.download.done", { name: result.data.name, count: result.data.count }));
        if (result.data.total > result.data.count) {
          toast.info(t("accounts.download.capped", { shown: result.data.count, total: result.data.total }));
        }
      } else if (result.error.kind === "signedOut") goToSignIn(locale);
      else toast.error(errorText(result.error, t));
    });
  };

  return (
    <Button variant="secondary" size="lg" icon={Download} busy={busy} onClick={run}>
      {t("accounts.download.button")}
    </Button>
  );
}
