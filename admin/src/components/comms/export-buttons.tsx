"use client";

import { FileSpreadsheet, FileText } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { errorText, type ActionResult } from "@/lib/action-result";
import { goToSignIn } from "@/lib/use-server-form";

import { saveDownloadedFile } from "./save-file";

type Downloaded = { name: string; type: string; base64: string };

/** "Download Excel" and "Download PDF" for the list as filtered now (the server makes the file). */
export function ExportButtons({ onExport }: { onExport: (format: "excel" | "pdf") => Promise<ActionResult<Downloaded>> }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState<"excel" | "pdf" | null>(null);
  const [, startTransition] = useTransition();

  const run = (format: "excel" | "pdf") => {
    setBusy(format);
    startTransition(async () => {
      const result = await onExport(format);
      setBusy(null);
      if (result.ok) {
        saveDownloadedFile(result.data);
        toast.success(t("comms.export.done", { name: result.data.name }));
      } else if (result.error.kind === "signedOut") goToSignIn(locale);
      else toast.error(errorText(result.error, t));
    });
  };

  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="secondary" size="md" icon={FileSpreadsheet} busy={busy === "excel"} disabled={busy === "pdf"} onClick={() => run("excel")}>
        {t("comms.export.excel")}
      </Button>
      <Button variant="secondary" size="md" icon={FileText} busy={busy === "pdf"} disabled={busy === "excel"} onClick={() => run("pdf")}>
        {t("comms.export.pdf")}
      </Button>
    </div>
  );
}
