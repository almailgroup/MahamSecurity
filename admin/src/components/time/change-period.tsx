"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { Checkbox, DateField, FieldError, RadioGroup, Select, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { shiftHours } from "@/lib/time/format";
import type { Option, Shift, Workforce } from "@/lib/time/model";
import { changePeriodSchema, STANDARD_SHIFT_NAMES } from "@/lib/time/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { changePeriod, type PeriodResult } from "@/server/actions/time-scheduling";

const NAME_KEYS = { Morning: "time.changePeriod.morning", Afternoon: "time.changePeriod.afternoon", Evening: "time.changePeriod.evening" } as const;

/**
 * Change period: new shift times for some people's schedules at one site, for some days
 * (POST /scheduling/change-period). The server answers per person; those it could not change are
 * listed with the reason, and the form stays so they can be tried again.
 */
export function ChangePeriodForm({
  people,
  sites,
  shifts,
  today,
  back,
}: {
  people: Record<Workforce, Option[] | null>;
  sites: Option[] | null;
  shifts: Shift[] | null;
  today: string;
  back: string;
}) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const form = useServerForm(changePeriodSchema(today));
  const [workforce, setWorkforce] = useState<Workforce>("employee");
  const [site, setSite] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [shift, setShift] = useState("");
  const [results, setResults] = useState<{ list: PeriodResult[]; done: number; total: number } | null>(null);
  const siteShifts = (shifts ?? []).filter((entry) => entry.siteId === site && entry.active);
  const picked = siteShifts.find((entry) => entry.id === shift);
  const options = people[workforce];
  const names = new Map((options ?? []).map((entry) => [entry.value, entry.label]));
  const standardName = picked && (STANDARD_SHIFT_NAMES as readonly string[]).includes(picked.name) ? picked.name : "";

  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => changePeriod(values),
        (result) => {
          const data = result.data;
          if (data && data.done < data.total) {
            setResults({ list: data.results, done: data.done, total: data.total });
            return;
          }
          toast.success(t("time.changePeriod.done"));
          router.push(back);
        },
      )}
      className="flex max-w-3xl flex-col gap-6"
    >
      <input type="hidden" name="schedulingId" value="" />
      <RadioGroup
        name="assigneeUserType"
        legend={t("time.scheduling.who")}
        value={workforce === "supervisor" ? "8" : "5"}
        onValueChange={(value) => {
          setWorkforce(value === "8" ? "supervisor" : "employee");
          setChosen([]);
        }}
        error={form.fieldError("assigneeUserType")}
        options={[
          { value: "5", label: t("time.common.employees") },
          { value: "8", label: t("time.common.supervisors") },
        ]}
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
        }}
        error={form.fieldError("siteId")}
      />
      <fieldset className="flex flex-col gap-3" aria-describedby={form.fieldError("assigneeIds") ? "people-error" : undefined}>
        <legend className="mb-2 text-body font-semibold text-fg">{workforce === "supervisor" ? t("time.changePeriod.supervisors") : t("time.changePeriod.employees")}</legend>
        <input type="hidden" name="assigneeIds" value={chosen.join(",")} />
        {options === null ? <Notice kind="error">{t("time.scheduling.peopleFailed")}</Notice> : null}
        <div className="grid max-h-80 gap-1 overflow-y-auto rounded-card border border-outline p-3 sm:grid-cols-2">
          {(options ?? []).map((entry) => (
            <Checkbox
              key={entry.value}
              label={entry.label}
              checked={chosen.includes(entry.value)}
              onChange={(event) => setChosen((current) => (event.target.checked ? [...current, entry.value] : current.filter((id) => id !== entry.value)))}
            />
          ))}
        </div>
        <p className="text-caption text-fg-muted">{t("time.changePeriod.chosen", { count: chosen.length })}</p>
        <FieldError id="people-error">{form.fieldError("assigneeIds")}</FieldError>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <DateField name="fromDate" label={t("time.scheduling.firstDay")} min={today} error={form.fieldError("fromDate")} />
        <DateField name="toDate" label={t("time.scheduling.lastDay")} min={today} error={form.fieldError("toDate")} />
      </div>
      <RadioGroup
        name="mode"
        legend={t("time.changePeriod.shiftMode")}
        value={mode}
        onValueChange={(value) => setMode(value === "new" ? "new" : "existing")}
        options={[
          { value: "existing", label: t("time.changePeriod.existing"), help: t("time.changePeriod.existingHelp") },
          { value: "new", label: t("time.changePeriod.newTimes"), help: t("time.changePeriod.newTimesHelp") },
        ]}
      />
      {mode === "existing" ? (
        <>
          <Select
            name="shiftId"
            label={t("time.common.shift")}
            placeholder={site ? t("time.scheduling.chooseShift") : t("time.scheduling.siteFirst")}
            help={site && siteShifts.length === 0 ? t("time.scheduling.noShifts") : undefined}
            options={siteShifts.map((entry) => ({ value: entry.id, label: `${entry.name} (${shiftHours(entry.start, entry.end, intlLocale)})` }))}
            value={shift}
            onChange={(event) => setShift(event.target.value)}
            error={form.fieldError("shiftId")}
          />
          <input type="hidden" name="shiftName" value={standardName} />
          <input type="hidden" name="startTime" value={picked?.start ?? ""} />
          <input type="hidden" name="endTime" value={picked?.end ?? ""} />
        </>
      ) : (
        <>
          <input type="hidden" name="shiftId" value="new" />
          <Select
            name="shiftName"
            label={t("time.changePeriod.shiftName")}
            placeholder={t("time.changePeriod.chooseName")}
            options={STANDARD_SHIFT_NAMES.map((name) => ({ value: name, label: t(NAME_KEYS[name]) }))}
            error={form.fieldError("shiftName")}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="startTime" type="time" label={t("time.shifts.start")} help={t("time.changePeriod.startHelp")} error={form.fieldError("startTime")} />
            <TextField name="endTime" type="time" label={t("time.shifts.end")} help={t("time.shifts.endHelp")} error={form.fieldError("endTime")} />
          </div>
        </>
      )}
      {mode === "existing" && (form.fieldError("startTime") || form.fieldError("endTime")) ? <Notice kind="error">{form.fieldError("endTime") ?? form.fieldError("startTime")}</Notice> : null}
      {results ? (
        <Notice kind="error">
          <span className="flex flex-col gap-2">
            <span>{t("time.changePeriod.partly", { done: results.done, total: results.total })}</span>
            <ul className="flex list-disc flex-col gap-1 ps-5">
              {results.list
                .filter((entry) => !entry.done)
                .map((entry) => (
                  <li key={entry.id}>
                    <bdi>{names.get(entry.id) ?? entry.id}</bdi>: {entry.reason}
                  </li>
                ))}
            </ul>
          </span>
        </Notice>
      ) : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" onClick={() => router.push(back)}>
          {t("time.common.cancel")}
        </Button>
        <Button type="submit" busy={form.pending}>
          {t("time.changePeriod.save")}
        </Button>
      </ButtonRow>
    </form>
  );
}
