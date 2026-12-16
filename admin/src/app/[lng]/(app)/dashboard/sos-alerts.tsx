"use client";

import { Siren, X } from "lucide-react";
import { useEffect, useState } from "react";

import { useRealtimeConnect, useRealtimeEmit, useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { ButtonLink, IconButton } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { formatTime } from "@/lib/companies/format";
import { TEN_MINUTES, toAlert, type Alert } from "@/lib/companies/sos";

/**
 * SOS alerts that arrive while the dashboard is open (the `sosAlert` socket event), kept for 10
 * minutes like the old dashboard. Nothing is shown when there are none.
 */
export function SosAlerts({ sosHref }: { sosHref: string | null }) {
  const { t, intlLocale } = useI18n();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const emit = useRealtimeEmit();

  // Alerts already active (last 10 minutes) when the page opens or the socket reconnects.
  useRealtimeConnect(() => {
    emit("getActiveSosAlerts");
  });

  useRealtimeEvent("sosAlert", (payload) => {
    const alert = toAlert(payload);
    if (!alert) return;
    setAlerts((current) => (current.some((entry) => entry.id === alert.id) ? current : [alert, ...current]));
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setAlerts((current) => current.filter((entry) => now - entry.at <= TEN_MINUTES));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (alerts.length === 0) return null;

  return (
    <section
      aria-labelledby="sos-alerts-heading"
      role="alert"
      className="flex flex-col gap-4 rounded-card border-2 border-danger bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="sos-alerts-heading" className="flex items-center gap-2 text-heading font-semibold text-danger-fg">
          <Siren aria-hidden="true" className="size-6" />
          {t("dashboard.sos.title")}
        </h2>
        {sosHref ? (
          <ButtonLink href={sosHref} variant="danger" size="md">
            {t("dashboard.sos.view")}
          </ButtonLink>
        ) : null}
      </div>
      <ul className="flex flex-col gap-3">
        {alerts.map((alert) => (
          <li key={alert.id} className="flex items-start justify-between gap-3 rounded-control bg-surface-muted p-4">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-body font-semibold break-words text-fg">
                {t("dashboard.sos.from", { name: alert.name || "—" })}
              </p>
              <p className="text-body break-words text-fg">{alert.message || t("dashboard.sos.noMessage")}</p>
              <p className="text-caption text-fg-muted">
                {t("dashboard.sos.at", { time: formatTime(alert.at, intlLocale) })}
              </p>
            </div>
            <IconButton
              label={t("dashboard.sos.dismiss", { name: alert.name || "—" })}
              icon={X}
              onClick={() => setAlerts((current) => current.filter((entry) => entry.id !== alert.id))}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
