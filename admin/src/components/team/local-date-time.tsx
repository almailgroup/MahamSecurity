"use client";

import { useSyncExternalStore } from "react";

import { useI18n } from "@/i18n/client";
import { formatDay, formatDayTime, PLATFORM_TIME_ZONE } from "@/lib/team/dates";

const noChanges = () => () => undefined;
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || PLATFORM_TIME_ZONE;
const platformZone = () => PLATFORM_TIME_ZONE;

/**
 * "8 Dec 2026, 10:00 PM" in the browser's time zone. The server does not know that zone, so the
 * first paint uses Kuwait time and the browser corrects it if it differs.
 */
export function LocalDateTime({ value, dateOnly = false }: { value: string; dateOnly?: boolean }) {
  const { intlLocale } = useI18n();
  const zone = useSyncExternalStore(noChanges, browserZone, platformZone);
  const text = dateOnly ? formatDay(value, intlLocale, zone) : formatDayTime(value, intlLocale, zone);
  if (!text) return null;
  return <time dateTime={value}>{text}</time>;
}
