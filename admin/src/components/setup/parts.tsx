"use client";

import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { DialogButtons } from "@/components/time/parts";
import { TextArea, TextField } from "@/components/ui/fields";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import type { ActionResult } from "@/lib/action-result";
import { durationParts } from "@/lib/setup/numbers";
import { useServerForm } from "@/lib/use-server-form";
import { useToast } from "@/components/ui/toast";
import type { z } from "zod";

/** "2 days and 3 hours" in the page's language. */
export function useDuration() {
  const { t, intlLocale } = useI18n();
  return (total: number) => {
    const { days, hours, minutes } = durationParts(total);
    const parts: string[] = [];
    if (days) parts.push(t("setup.duration.days", { count: days }));
    if (hours) parts.push(t("setup.duration.hours", { count: hours }));
    if (minutes || parts.length === 0) parts.push(t("setup.duration.minutes", { count: minutes }));
    return new Intl.ListFormat(intlLocale, { type: "conjunction", style: "long" }).format(parts);
  };
}

const wholeOrNull = (value: string): number | null => (/^\d{1,6}$/.test(value.trim()) ? Number(value.trim()) : null);

/**
 * A box for a whole number with its unit after it, the server's range, and a sentence that says
 * what the number does ("Employees can check in up to 30 minutes before their shift starts.").
 * `says` gets the typed number (or null while it is not a whole number).
 */
export function NumberBox({
  name,
  label,
  defaultValue,
  min,
  max,
  unit = "minutes",
  says,
  error,
  onValue,
}: {
  name: string;
  label: string;
  defaultValue: number | null;
  min: number;
  max: number;
  unit?: "minutes" | "reminders";
  says?: (value: number) => string;
  error?: string;
  onValue?: (value: number | null) => void;
}) {
  const { t } = useI18n();
  const [value, setValue] = useState(defaultValue === null ? "" : String(defaultValue));
  const number = wholeOrNull(value);
  const sentence = number !== null && says ? says(number) : "";
  return (
    <TextField
      name={name}
      label={label}
      value={value}
      inputMode="numeric"
      autoComplete="off"
      maxLength={6}
      onChange={(event) => {
        setValue(event.target.value);
        onValue?.(wholeOrNull(event.target.value));
      }}
      help={[sentence, t("setup.duration.range", { min, max })].filter(Boolean).join(" ")}
      error={error}
      className="[&_.flex-1]:max-w-40"
      end={<span className="flex min-w-0 items-center text-body text-fg-muted">{t(`setup.units.${unit}`)}</span>}
    />
  );
}

/** A minutes sentence: `{duration}` is filled with "2 days" and the like. */
export function useSays() {
  const { t } = useI18n();
  const duration = useDuration();
  return (key: MessageKey) => (value: number) => t(key, { duration: duration(value) });
}

/**
 * Asks for a reason before refusing; `field` is the name the Server Action uses for its field
 * message, and the schema holds the server's limits.
 */
export function ReasonDialog<S extends z.ZodType>({
  open,
  title,
  intro,
  field,
  schema,
  min,
  max,
  save,
  cancel,
  onClose,
  action,
}: {
  open: boolean;
  title: string;
  intro: string;
  field: string;
  schema: S;
  min: number;
  max: number;
  save: string;
  cancel: string;
  onClose: () => void;
  action: (reason: string) => Promise<ActionResult<unknown>>;
}) {
  return (
    <FormDialog open={open} title={title} onClose={onClose}>
      {open ? <ReasonForm intro={intro} field={field} schema={schema} min={min} max={max} save={save} cancel={cancel} onDone={onClose} action={action} /> : null}
    </FormDialog>
  );
}

function ReasonForm<S extends z.ZodType>({
  intro,
  field,
  schema,
  min,
  max,
  save,
  cancel,
  onDone,
  action,
}: {
  intro: string;
  field: string;
  schema: S;
  min: number;
  max: number;
  save: string;
  cancel: string;
  onDone: () => void;
  action: (reason: string) => Promise<ActionResult<unknown>>;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(schema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => action(String((values as Record<string, unknown>)[field] ?? "")) as Promise<ActionResult>,
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg">{intro}</p>
      <TextArea name={field} label={t("time.common.reason")} help={t("setup.requests.reasonHelp", { min, max })} maxLength={max} error={form.fieldError(field)} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={cancel} save={save} busy={form.pending} danger />
    </form>
  );
}
