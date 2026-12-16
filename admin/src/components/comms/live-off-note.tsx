"use client";

import { RefreshCw } from "lucide-react";

import { useRealtimeStatus } from "@/components/realtime/realtime-provider";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useI18n } from "@/i18n/client";

/**
 * "Live updates are off — Refresh", only while the socket is down (or not set up). Used on the
 * chat and ticket conversation screens, where new messages would otherwise arrive by themselves.
 */
export function LiveOffNote({ onRefresh, refreshing = false }: { onRefresh: () => void; refreshing?: boolean }) {
  const { t } = useI18n();
  const status = useRealtimeStatus();
  if (status !== "down" && status !== "off") return null;
  return (
    <Notice
      kind="info"
      action={
        <Button variant="secondary" size="md" icon={RefreshCw} busy={refreshing} onClick={onRefresh}>
          {t("comms.live.refresh")}
        </Button>
      }
    >
      {t("comms.live.off")}
    </Notice>
  );
}
