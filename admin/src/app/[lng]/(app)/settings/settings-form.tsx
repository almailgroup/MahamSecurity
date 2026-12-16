"use client";

import { Check } from "lucide-react";
import { useId } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { Button } from "@/components/ui/button";
import { FieldError, Select, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { settingsSchema, splitMinutes, timeUnits, type AdminSettings, type SettingId } from "@/lib/team/admin-settings";
import { useServerForm } from "@/lib/use-server-form";
import { saveAdminSettings } from "@/server/actions/admin-settings";

/** One setting: a whole number and minutes / hours / days, with one plain sentence about it. */
function TimeSetting({
  id,
  minutes,
  error,
  disabled,
}: {
  id: SettingId;
  minutes: number;
  error?: string;
  disabled: boolean;
}) {
  const { t } = useI18n();
  const start = splitMinutes(minutes);
  const errorId = useId();
  return (
    <fieldset className="flex flex-col gap-3 border-t border-outline pt-5 first:border-t-0 first:pt-0">
      <legend className="sr-only">{t(`settings.${id}.label`)}</legend>
      <div className="flex flex-col gap-1">
        <p aria-hidden="true" className="text-body font-semibold text-fg">
          {t(`settings.${id}.label`)}
        </p>
        <p className="max-w-prose text-body text-fg-muted">
          {t(`settings.${id}.help`)} {t(`settings.range.${id}`)}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,14rem)]">
        {/* The problem is shown under both boxes (full width), not squeezed under the number. */}
        <TextField
          name={id}
          label={t("settings.amount")}
          defaultValue={String(start.value)}
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          dir="ltr"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          inputClassName={error ? "border-danger-fg!" : undefined}
          disabled={disabled}
        />
        <Select
          name={`${id}Unit`}
          label={t("settings.unit")}
          defaultValue={start.unit}
          options={timeUnits.map((unit) => ({ value: unit, label: t(`settings.units.${unit}`) }))}
          disabled={disabled}
        />
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </fieldset>
  );
}

export function SettingsForm({ settings, canEdit }: { settings: AdminSettings; canEdit: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(settingsSchema);
  const readOnly = !canEdit;

  return (
    <form
      noValidate
      onSubmit={form.submit(saveAdminSettings, (result) => {
        if (result.message) toast.success(result.message);
      })}
      onChange={form.handleChange}
      className="flex max-w-3xl flex-col gap-6"
    >
      {readOnly ? <Notice>{t("settings.readOnly")}</Notice> : null}
      <Section title={t("settings.tickets.title")} description={t("settings.tickets.description")}>
        <div className="flex flex-col gap-5">
          <TimeSetting id="reminder" minutes={settings.reminder} error={form.fieldError("reminder")} disabled={readOnly} />
          <TimeSetting id="escalation" minutes={settings.escalation} error={form.fieldError("escalation")} disabled={readOnly} />
        </div>
      </Section>
      <Section title={t("settings.chat.title")} description={t("settings.chat.description")}>
        <TimeSetting id="chatEdit" minutes={settings.chatEdit} error={form.fieldError("chatEdit")} disabled={readOnly} />
      </Section>
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      {canEdit ? (
        <div>
          <Button type="submit" size="lg" icon={Check} busy={form.pending}>
            {t("settings.save")}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
