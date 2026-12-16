"use client";

import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import type { PackageState } from "@/lib/companies/dates";
import { formatDay } from "@/lib/companies/format";

export function CompanyStatus({ active }: { active: boolean }) {
  const { t } = useI18n();
  return (
    <StatusBadge tone={active ? "success" : "neutral"}>
      {active ? t("companies.status.active") : t("companies.status.off")}
    </StatusBadge>
  );
}

const tones: Record<PackageState["kind"], StatusTone> = {
  ok: "info",
  soon: "pending",
  today: "pending",
  ended: "danger",
  none: "neutral",
};

/** "45 days left", "Ends today", "Ended 3 days ago": words with a dot; amber within 14 days, red once ended. */
export function ExpiryBadge({ state }: { state: PackageState }) {
  const { t } = useI18n();
  const text =
    state.kind === "none"
      ? t("companies.expiry.none")
      : state.kind === "today"
        ? t("companies.expiry.today")
        : state.kind === "ended"
          ? t("companies.expiry.ended", { count: state.daysAgo })
          : t("companies.expiry.left", { count: state.daysLeft });
  return <StatusBadge tone={tones[state.kind]}>{text}</StatusBadge>;
}

/** "Ends 8 Dec 2026" / "Ended 8 Dec 2026". */
export function ExpiryDay({ state }: { state: PackageState }) {
  const { t, intlLocale } = useI18n();
  if (state.kind === "none") return null;
  const date = formatDay(state.day, intlLocale);
  return (
    <>{state.kind === "ended" ? t("companies.expiry.endedOn", { date }) : t("companies.expiry.endsOn", { date })}</>
  );
}
