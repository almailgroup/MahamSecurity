"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";

export const RESEND_SECONDS = 60;

/** `0:42` with Latin digits in both languages. */
export function formatWait(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

/**
 * "Send a new code": a visible 60-second countdown, then the button works. `sentAt` is when the
 * last code was sent (from the server).
 */
export function ResendCode({
  sentAt,
  onResend,
  busy,
  waitKey,
  labelKey,
}: {
  sentAt: number;
  onResend: () => void;
  busy?: boolean;
  waitKey: MessageKey;
  labelKey: MessageKey;
}) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  const left = RESEND_SECONDS - (now - sentAt) / 1000;
  const waiting = left > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [waiting, sentAt]);

  return (
    <div className="flex flex-col gap-2">
      <Button variant="secondary" size="md" icon={RotateCw} disabled={waiting} busy={busy} onClick={onResend}>
        {t(labelKey)}
      </Button>
      {waiting ? (
        <p className="text-caption text-fg-muted" suppressHydrationWarning>
          {t(waitKey, { time: formatWait(left) })}
        </p>
      ) : null}
    </div>
  );
}
