"use client";

import { Siren, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useFreshOnReturn } from "@/components/realtime/fresh-on-return";
import { useRealtimeConnect, useRealtimeEmit, useRealtimeEvent } from "@/components/realtime/realtime-provider";
import { LocalDateTime } from "@/components/team/local-date-time";
import { ButtonLink, IconButton } from "@/components/ui/button";
import { Switch } from "@/components/ui/fields";
import { useI18n } from "@/i18n/client";
import { ACTIVE_WINDOW_MS, readSosEvent, type Sos } from "@/lib/sos/alerts";

import { useSosSound } from "./sos-sound";
import { isolate } from "@/lib/comms/bidi";

/**
 * A red banner for SOS alerts that are active now: those the server reports on connect
 * (`getActiveSosAlerts`, last 10 minutes) and new ones as they arrive (`sosAlert`). A sound plays
 * for brand-new alerts only when the person turned it on. The list below refreshes by itself.
 */
export function SosLive({ detailsBase, knownIds }: { detailsBase: string; knownIds: string[] }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const emit = useRealtimeEmit();
  const sound = useSosSound();
  const [alerts, setAlerts] = useState<Sos[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const known = useRef(new Set(knownIds));
  useFreshOnReturn(knownIds);

  useRealtimeConnect(() => {
    emit("getActiveSosAlerts");
  });

  useRealtimeEvent("sosAlert", (payload) => {
    const event = readSosEvent(payload);
    if (event?.type !== "new") return;
    const sos = event.sos;
    const age = Date.now() - Date.parse(sos.createdAt);
    if (Number.isFinite(age) && age > ACTIVE_WINDOW_MS) return;
    setAlerts((current) => (current.some((entry) => entry.id === sos.id) ? current : [sos, ...current]));
    if (!known.current.has(sos.id)) {
      known.current.add(sos.id);
      // Brand new (not only "still active"): ring when wanted, and show it in the list.
      if (!Number.isFinite(age) || age < 60_000) sound.play();
      router.refresh();
    }
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setAlerts((current) => current.filter((entry) => !(now - Date.parse(entry.createdAt) > ACTIVE_WINDOW_MS)));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const shown = alerts.filter((entry) => !hidden.includes(entry.id));

  return (
    <div className="flex flex-col gap-4">
      {shown.length > 0 ? (
        <section role="alert" aria-labelledby="sos-live-title" className="flex flex-col gap-4 rounded-card border-2 border-danger bg-surface p-4 sm:p-6">
          <h2 id="sos-live-title" className="flex items-center gap-2 text-heading font-semibold text-danger-fg">
            <Siren aria-hidden="true" className="size-6 flex-none" />
            {t("sos.live.title", { count: shown.length })}
          </h2>
          <ul className="flex flex-col gap-3">
            {shown.map((sos) => (
              <li key={sos.id} className="flex flex-col gap-3 rounded-control bg-surface-muted p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-body font-semibold break-words text-fg">
                    {t("sos.live.from", { name: isolate(sos.sender.name || t("sos.unknownPerson"), locale) })}
                  </p>
                  <p dir="auto" className="text-body break-words text-fg">
                    {sos.message || t("sos.noMessage")}
                  </p>
                  <p className="text-caption text-fg-muted">
                    {[sos.company, sos.site].filter(Boolean).map((part) => isolate(part, locale)).join(" · ")} {sos.company || sos.site ? "· " : ""}
                    <LocalDateTime value={sos.createdAt} />
                  </p>
                </div>
                <div className="flex flex-none items-center gap-3">
                  <ButtonLink href={`${detailsBase}/${sos.id}`} variant="danger" size="md" className="flex-1 sm:flex-none">
                    {t("sos.open")}
                  </ButtonLink>
                  <IconButton
                    icon={X}
                    label={t("sos.live.hide", { name: sos.sender.name || t("sos.unknownPerson") })}
                    onClick={() => setHidden((current) => [...current, sos.id])}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="rounded-card border border-outline bg-surface px-4 py-1">
        <Switch
          label={t("sos.sound.label")}
          help={t("sos.sound.help")}
          checked={sound.on}
          onChange={(event) => sound.setOn(event.target.checked)}
        />
      </div>
    </div>
  );
}
