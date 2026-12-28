"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DateField, RadioGroup, Select, TextArea } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { WorkforceSelect } from "@/components/time/scheduling";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/lib/action-result";
import { formatDay } from "@/lib/time/format";
import type { Leave, LeaveTypeChoice } from "@/lib/pay/model";
import { addMonths, LEAVE_REASON_MAX, leaveFormSchema } from "@/lib/pay/schemas";
import type { Option, Workforce } from "@/lib/time/model";
import { useServerForm } from "@/lib/use-server-form";
import { loadLeaveTypes, saveLeave } from "@/server/actions/pay-leave";

/**
 * File leave for someone, or change a request (POST /leave/apply-leave). Leave the company files is
 * approved at once. The leave types are the person's own (their policy's balances). Attachments are
 * not offered yet (see the report).
 */
export function LeaveForm({
  people,
  row,
  today,
  back,
}: {
  people: Record<Workforce, Option[] | null>;
  row?: Leave;
  today: string;
  back: string;
}) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const editing = Boolean(row);
  const form = useServerForm(leaveFormSchema(today, editing));
  const [workforce, setWorkforce] = useState<Workforce>("employee");
  const [person, setPerson] = useState(row?.person.id ?? "");
  const [types, setTypes] = useState<LeaveTypeChoice[] | null>(null);
  const [typesError, setTypesError] = useState("");
  const [type, setType] = useState(row?.typeId ?? "");
  const [from, setFrom] = useState(row?.from ?? "");
  const [to, setTo] = useState(row?.to ?? "");
  const [loading, startLoading] = useTransition();
  const options = people[workforce];
  const chosenType = types?.find((entry) => entry.id === type);

  useEffect(() => {
    if (!person) return;
    startLoading(async () => {
      const result = await loadLeaveTypes({ personId: person, editing });
      if (result.ok) {
        setTypes(result.data);
        setTypesError("");
      } else {
        setTypes([]);
        setTypesError(errorText(result.error, t));
      }
    });
  }, [person, editing, t]);

  const startDuration = row && row.days.length === 1 ? String(row.days[0]?.duration ?? 3) : "3";
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveLeave({ ...values, id: row?.id ?? "", personId: row?.person.id ?? "" }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          router.push(back);
        },
      )}
      className="flex max-w-3xl flex-col gap-8"
    >
      <Section title={t("pay.leave.whoSection")}>
        <div className="flex flex-col gap-5">
          {row ? (
            <p className="text-body text-fg">
              <bdi className="font-semibold">{row.person.name}</bdi>
            </p>
          ) : (
            <>
              <WorkforceSelect
                value={workforce}
                onChange={(next) => {
                  setWorkforce(next);
                  setPerson("");
                  setTypes(null);
                  setType("");
                }}
              />
              {options === null ? <Notice kind="error">{t("pay.errors.peopleFailed")}</Notice> : null}
              <Select
                name="assigneeId"
                label={workforce === "supervisor" ? t("time.common.supervisor") : t("time.common.employee")}
                placeholder={t("pay.leave.choosePerson")}
                value={person}
                onChange={(event) => {
                  setPerson(event.target.value);
                  setTypes(null);
                  setType("");
                }}
                options={options ?? []}
                error={form.fieldError("assigneeId")}
              />
            </>
          )}
          <Select
            name="companyLeaveTypeId"
            label={t("pay.leave.type")}
            placeholder={person ? (loading ? t("common.loading") : t("pay.leave.chooseType")) : t("pay.leave.choosePersonFirst")}
            value={type}
            onChange={(event) => setType(event.target.value)}
            options={(types ?? []).map((entry) => ({ value: entry.id, label: t("pay.leave.typeOption", { name: entry.name, count: entry.remaining }) }))}
            help={chosenType ? t("pay.leave.remaining", { count: chosenType.remaining }) : undefined}
            error={form.fieldError("companyLeaveTypeId")}
          />
          {typesError ? <Notice kind="error">{typesError}</Notice> : null}
          {types && types.length === 0 && !typesError ? <Notice kind="info">{t("pay.leave.noTypes")}</Notice> : null}
          {chosenType?.medical ? <Notice kind="info">{t("pay.leave.medicalNote")}</Notice> : null}
        </div>
      </Section>
      <Section title={t("pay.leave.whenSection")} description={editing ? undefined : t("pay.leave.window", { from: formatDay(addMonths(today, -1), intlLocale), to: formatDay(addMonths(today, 3), intlLocale) })}>
        <div className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <DateField name="from" label={t("pay.leave.from")} value={from} onChange={(event) => setFrom(event.target.value)} error={form.fieldError("from")} />
            <DateField name="to" label={t("pay.leave.to")} value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} error={form.fieldError("to")} />
          </div>
          <RadioGroup
            name="duration"
            legend={t("pay.leave.durationLabel")}
            help={t("pay.leave.durationHelp")}
            defaultValue={startDuration}
            error={form.fieldError("duration")}
            options={[
              { value: "3", label: t("pay.leave.duration.fullDay") },
              { value: "1", label: t("pay.leave.duration.firstHalf") },
              { value: "2", label: t("pay.leave.duration.secondHalf") },
            ]}
          />
          <p className="text-label text-fg-muted">{t("pay.leave.daysNote")}</p>
        </div>
      </Section>
      <TextArea
        name="reason"
        label={t("time.common.reason")}
        help={t("pay.leave.reasonHelp", { min: 2, max: LEAVE_REASON_MAX })}
        maxLength={LEAVE_REASON_MAX}
        defaultValue={row?.reason ?? ""}
        error={form.fieldError("reason")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" size="lg" onClick={() => router.push(back)}>
          {t("time.common.cancel")}
        </Button>
        <Button type="submit" size="lg" busy={form.pending}>
          {editing ? t("time.common.saveChanges") : t("pay.leave.add")}
        </Button>
      </ButtonRow>
    </form>
  );
}
