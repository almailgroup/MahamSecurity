"use client";

import { Download } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { saveDownloadedFile } from "@/components/comms/save-file";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { Status } from "@/components/time/parts";
import { useI18n } from "@/i18n/client";
import type { ActionError } from "@/lib/action-result";
import { monthNames } from "@/lib/companies/format";
import type { Month } from "@/lib/pay/filters";
import { releasedLabel } from "@/lib/pay/labels";
import type { Payslip } from "@/lib/pay/model";
import { formatDay } from "@/lib/time/format";
import { downloadPayslip } from "@/server/actions/pay-payroll";

import { Money } from "./parts";

/** Year and month choices up to this month; the address keeps the choice. */
export function MonthChooser({ chosen, today, firstYear, keep }: { chosen: Month; today: string; firstYear: number; keep?: Record<string, string> }) {
  const { t, intlLocale } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [thisYear, thisMonth] = today.split("-").map(Number) as [number, number];
  const names = monthNames(intlLocale, "long");
  const years = Array.from({ length: Math.max(1, thisYear - firstYear + 1) }, (_, index) => thisYear - index);
  const go = (month: number, year: number) => {
    const safeMonth = year === thisYear && month > thisMonth ? thisMonth : month;
    const query = new URLSearchParams({ ...keep, month: String(safeMonth), year: String(year) });
    router.replace(`${pathname}?${query.toString()}`, { scroll: false });
  };
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Select
        label={t("pay.payslip.year")}
        value={String(chosen.year)}
        onChange={(event) => go(chosen.month, Number(event.target.value))}
        options={years.map((year) => ({ value: String(year), label: String(year) }))}
      />
      <Select
        label={t("pay.payslip.month")}
        value={String(chosen.month)}
        onChange={(event) => go(Number(event.target.value), chosen.year)}
        options={names.map((name, index) => ({ value: String(index + 1), label: name, disabled: chosen.year === thisYear && index + 1 > thisMonth }))}
      />
    </div>
  );
}

/** GET /payroll/monthly-summary for one person and month, with the PDF once the salary is released. */
export function PayslipView({ slip, personId, chosen, zone }: { slip: Payslip; personId: string; chosen: Month; zone: string }) {
  const { t, intlLocale } = useI18n();
  const [busy, startBusy] = useTransition();
  const [problem, setProblem] = useState<ActionError | null>(null);
  const download = () =>
    startBusy(async () => {
      setProblem(null);
      const result = await downloadPayslip({ id: personId, number: slip.number, ...chosen });
      if (!result.ok) return setProblem(result.error);
      saveDownloadedFile(result.data);
    });
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-4">
        <Status label={releasedLabel(slip.released)} />
        {slip.released ? (
          <Button icon={Download} busy={busy} onClick={download}>
            {t("pay.payslip.download")}
          </Button>
        ) : (
          <p className="text-body text-fg-muted">{t("pay.payslip.notReleased")}</p>
        )}
      </div>
      <FormProblem problem={problem} />
      <Section title={t("pay.payslip.person")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("time.common.person"), value: slip.name },
            { label: t("pay.payslip.number"), value: slip.number, ltr: true },
            { label: t("time.common.email"), value: slip.email, ltr: true },
            { label: t("pay.payroll.mobile"), value: slip.mobile, ltr: true },
            { label: t("pay.payslip.type"), value: slip.type },
            { label: t("pay.payslip.joined"), value: slip.joined ? formatDay(slip.joined, intlLocale, zone) : "" },
          ]}
        />
      </Section>
      <Section title={t("pay.payroll.bankSection")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("pay.payroll.holder"), value: slip.bank.holder },
            { label: t("pay.payroll.accountNumber"), value: slip.bank.accountNumber, ltr: true },
            { label: t("pay.payroll.bankName"), value: slip.bank.bankName },
            { label: t("pay.payroll.swift"), value: slip.bank.swift, ltr: true },
          ]}
        />
      </Section>
      <Section title={t("pay.payslip.days")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("pay.payslip.workingDays"), value: t("pay.leave.dayCount", { count: slip.workingDays }) },
            { label: t("pay.payslip.presentDays"), value: t("pay.leave.dayCount", { count: slip.presentDays }) },
            { label: t("pay.payslip.leaves"), value: t("pay.leave.dayCount", { count: slip.leaves }) },
            { label: t("pay.payslip.holidays"), value: t("pay.leave.dayCount", { count: slip.holidays }) },
          ]}
        />
      </Section>
      <Section title={t("pay.payslip.pay")} description={t("pay.payslip.kwdNote")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("pay.payroll.basic"), value: <Money value={slip.basic} /> },
            { label: t("pay.payroll.gross"), value: <Money value={slip.gross} /> },
            { label: t("pay.payroll.net"), value: <Money value={slip.net} /> },
            { label: t("pay.payslip.totalWage"), value: <Money value={slip.totalWage} /> },
            { label: t("pay.payslip.presentWage"), value: <Money value={slip.presentWage} /> },
            { label: t("pay.payslip.overtime"), value: <Money value={slip.overtime} /> },
            { label: t("pay.run.bonus"), value: <Money value={slip.bonus} /> },
            ...(slip.bonusNote ? [{ label: t("pay.run.bonusNote"), value: slip.bonusNote }] : []),
            { label: t("pay.run.penalty"), value: <Money value={slip.penalty} /> },
            { label: t("pay.payslip.leaveCut"), value: <Money value={slip.leaveCut} /> },
            { label: t("pay.payslip.absentCut"), value: <Money value={slip.absentCut} /> },
            { label: t("pay.payslip.tax"), value: <Money value={slip.tax} /> },
            { label: t("pay.payslip.payable"), value: <strong className="font-semibold"><Money value={slip.payable} /></strong> },
          ]}
        />
      </Section>
      <Notice kind="info">{t("time.common.storedAmount")}</Notice>
    </div>
  );
}
