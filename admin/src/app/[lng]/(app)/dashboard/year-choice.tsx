"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useTransition } from "react";

import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { useI18n } from "@/i18n/client";

/** "This year / Last year" for the revenue chart (the old one had a 50-year dropdown). */
export function YearChoice({ year, thisYear }: { year: number; thisYear: number }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();
  // The new choice shows straight away while the chart loads.
  const [shown, show] = useOptimistic(year, (_current: number, next: number) => next);

  return (
    <SegmentedChoice
      name="revenue-year"
      legend={t("dashboard.revenue.choose")}
      value={String(shown)}
      onValueChange={(value) => {
        const next = new URLSearchParams(params.toString());
        if (value === String(thisYear)) next.delete("year");
        else next.set("year", value);
        const query = next.toString();
        start(() => {
          show(Number(value));
          router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
        });
      }}
      options={[
        { value: String(thisYear), label: t("dashboard.revenue.thisYear", { year: String(thisYear) }) },
        { value: String(thisYear - 1), label: t("dashboard.revenue.lastYear", { year: String(thisYear - 1) }) },
      ]}
      className="max-w-md"
    />
  );
}
