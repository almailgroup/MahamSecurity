"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { Checkbox, DateField, RadioGroup, Select } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { formatDays, shiftHours } from "@/lib/time/format";
import type { Option, Schedule, Shift, Workforce } from "@/lib/time/model";
import { scheduleSchema } from "@/lib/time/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { saveSchedule } from "@/server/actions/time-scheduling";

export type PickInstruction = { id: string; title: string; siteId: string };

/**
 * Add or edit a schedule: one person, one site, one shift, from one day to another (the server keeps
 * a single date range, so there is no repeat). Once a schedule has started only its last day and
 * instructions can change (the server's rule).
 */
export function ScheduleForm({
  schedule,
  people,
  sites,
  shifts,
  instructions,
  today,
  back,
  workforce: startWorkforce,
}: {
  schedule: Schedule | null;
  people: Record<Workforce, Option[] | null>;
  sites: Option[] | null;
  shifts: Shift[] | null;
  instructions: PickInstruction[] | null;
  today: string;
  back: string;
  workforce: Workforce;
}) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const form = useServerForm(scheduleSchema(today, Boolean(schedule)));
  const running = schedule?.state === "running";
  const [workforce, setWorkforce] = useState<Workforce>(schedule?.workforce ?? startWorkforce);
  const [site, setSite] = useState(schedule?.site?.id ?? "");
  const [shift, setShift] = useState(schedule?.shift?.id ?? "");
  const [chosen, setChosen] = useState<string[]>(schedule?.instructions.map((entry) => entry.id) ?? []);
  const siteShifts = (shifts ?? []).filter((entry) => entry.siteId === site && (entry.active || entry.id === shift));
  const siteInstructions = (instructions ?? []).filter((entry) => entry.siteId === site);
  const pickedShift = siteShifts.find((entry) => entry.id === shift);
  const options = people[workforce];
  const toggle = (id: string, on: boolean) => setChosen((current) => (on ? [...current, id] : current.filter((entry) => entry !== id)));

  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveSchedule({ ...values, id: schedule?.id ?? "" }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          router.push(back);
        },
      )}
      className="flex max-w-3xl flex-col gap-6"
    >
      {running ? <Notice kind="info">{t("time.scheduling.runningNote")}</Notice> : null}
      {schedule ? (
        <input type="hidden" name="assigneeUserType" value={workforce === "supervisor" ? "8" : "5"} />
      ) : (
        <RadioGroup
          name="assigneeUserType"
          legend={t("time.scheduling.who")}
          value={workforce === "supervisor" ? "8" : "5"}
          onValueChange={(value) => setWorkforce(value === "8" ? "supervisor" : "employee")}
          error={form.fieldError("assigneeUserType")}
          options={[
            { value: "5", label: t("time.common.employee") },
            { value: "8", label: t("time.common.supervisor") },
          ]}
        />
      )}
      {running ? (
        <>
          <input type="hidden" name="assigneeId" value={schedule.person.id} />
          <input type="hidden" name="siteId" value={site} />
          <input type="hidden" name="shiftId" value={shift} />
          <input type="hidden" name="fromDate" value={schedule.from} />
          <dl className="grid gap-4 sm:grid-cols-2">
            <Fixed label={workforce === "supervisor" ? t("time.common.supervisor") : t("time.common.employee")} value={schedule.person.name} />
            <Fixed label={t("time.common.site")} value={schedule.site?.name ?? ""} />
            <Fixed label={t("time.common.shift")} value={schedule.shift ? `${schedule.shift.name} · ${shiftHours(schedule.shift.start, schedule.shift.end, intlLocale)}` : ""} />
            <Fixed label={t("time.scheduling.firstDay")} value={formatDays(schedule.from, schedule.from, intlLocale)} />
          </dl>
        </>
      ) : (
        <>
          {options === null ? <Notice kind="error">{t("time.scheduling.peopleFailed")}</Notice> : null}
          <Select
            key={workforce}
            name="assigneeId"
            label={workforce === "supervisor" ? t("time.common.supervisor") : t("time.common.employee")}
            placeholder={workforce === "supervisor" ? t("time.scheduling.chooseSupervisor") : t("time.scheduling.chooseEmployee")}
            options={options ?? []}
            defaultValue={schedule?.person.id ?? ""}
            error={form.fieldError("assigneeId")}
          />
          {sites === null ? <Notice kind="error">{t("time.common.sitesFailed")}</Notice> : null}
          <Select
            name="siteId"
            label={t("time.common.site")}
            placeholder={t("time.common.chooseSite")}
            options={sites ?? []}
            value={site}
            onChange={(event) => {
              setSite(event.target.value);
              setShift("");
              setChosen([]);
            }}
            error={form.fieldError("siteId")}
          />
          <Select
            name="shiftId"
            label={t("time.common.shift")}
            placeholder={site ? t("time.scheduling.chooseShift") : t("time.scheduling.siteFirst")}
            help={pickedShift ? shiftHours(pickedShift.start, pickedShift.end, intlLocale) : site && siteShifts.length === 0 ? t("time.scheduling.noShifts") : undefined}
            options={siteShifts.map((entry) => ({ value: entry.id, label: `${entry.name} (${shiftHours(entry.start, entry.end, intlLocale)})` }))}
            value={shift}
            onChange={(event) => setShift(event.target.value)}
            error={form.fieldError("shiftId")}
          />
          <DateField name="fromDate" label={t("time.scheduling.firstDay")} min={schedule ? undefined : today} defaultValue={schedule?.from} error={form.fieldError("fromDate")} />
        </>
      )}
      <DateField name="toDate" label={t("time.scheduling.lastDay")} help={t("time.scheduling.lastDayHelp")} min={today} defaultValue={schedule?.to} error={form.fieldError("toDate")} />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-body font-semibold text-fg">{t("time.scheduling.instructions")}</legend>
        <input type="hidden" name="instructions" value={chosen.join(",")} />
        {instructions === null ? <Notice kind="error">{t("time.scheduling.instructionsFailed")}</Notice> : null}
        {!site ? (
          <p className="text-body text-fg-muted">{t("time.scheduling.instructionsSiteFirst")}</p>
        ) : siteInstructions.length === 0 ? (
          <p className="text-body text-fg-muted">{t("time.scheduling.noSiteInstructions")}</p>
        ) : (
          siteInstructions.map((entry) => (
            <Checkbox key={entry.id} label={entry.title} checked={chosen.includes(entry.id)} onChange={(event) => toggle(entry.id, event.target.checked)} />
          ))
        )}
      </fieldset>
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" onClick={() => router.push(back)}>
          {t("time.common.cancel")}
        </Button>
        <Button type="submit" busy={form.pending}>
          {schedule ? t("time.common.saveChanges") : t("time.scheduling.add")}
        </Button>
      </ButtonRow>
    </form>
  );
}

function Fixed({ label, value }: { label: string; value: string }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-caption font-medium text-fg-muted">{label}</dt>
      <dd className="text-body text-fg">
        <bdi>{value || t("time.common.notSet")}</bdi>
      </dd>
    </div>
  );
}
