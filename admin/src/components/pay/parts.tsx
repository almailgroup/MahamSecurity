"use client";

import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { RadioGroup, TextArea } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { DialogButtons } from "@/components/time/parts";
import { useI18n } from "@/i18n/client";
import type { ActionResult } from "@/lib/action-result";
import { formatKwd } from "@/lib/companies/format";
import { leaveRefuseSchema, penaltyRevokeSchema, REFUSE_REASON_MAX } from "@/lib/pay/schemas";
import type { PreviousFinal } from "@/lib/time/model";
import { useServerForm } from "@/lib/use-server-form";

/** KWD with 3 decimals, numbers in the page's language. */
export function Money({ value }: { value: number | null }) {
  const { intlLocale } = useI18n();
  return <bdi>{value === null ? "" : formatKwd(value, intlLocale)}</bdi>;
}

/** A 44px tick box for choosing a row; its name says which row. */
export function RowCheck({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <label className="inline-flex size-control-md cursor-pointer items-center justify-center">
      <input type="checkbox" className="size-6 cursor-pointer rounded accent-brand" checked={checked} aria-label={label} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

type ReasonKind = "refuse" | "revoke";
const revokeOnly = penaltyRevokeSchema(false).pick({ revokeReason: true });

/**
 * Asks for a reason: refusing (2–500 characters, field `rejectionReason`) or taking back (a letter in
 * any language, field `revokeReason`), the names the Server Actions use for their field messages.
 */
export function ReasonDialog({
  open,
  kind,
  title,
  intro,
  save,
  onClose,
  action,
}: {
  open: boolean;
  kind: ReasonKind;
  title: string;
  intro?: string;
  save: string;
  onClose: () => void;
  action: (reason: string) => Promise<ActionResult<unknown>>;
}) {
  return (
    <FormDialog open={open} title={title} onClose={onClose}>
      {open ? <ReasonForm kind={kind} intro={intro} save={save} onDone={onClose} action={action} /> : null}
    </FormDialog>
  );
}

function ReasonForm({ kind, intro, save, onDone, action }: { kind: ReasonKind; intro?: string; save: string; onDone: () => void; action: (reason: string) => Promise<ActionResult<unknown>> }) {
  const { t } = useI18n();
  const toast = useToast();
  const field = kind === "refuse" ? "rejectionReason" : "revokeReason";
  const form = useServerForm(kind === "refuse" ? leaveRefuseSchema : revokeOnly);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => action((values as Record<string, string>)[field] ?? "") as Promise<ActionResult>,
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      {intro ? <p className="text-body text-fg">{intro}</p> : null}
      <TextArea name={field} label={t("time.common.reason")} help={t("time.common.reasonHelp", { max: REFUSE_REASON_MAX })} maxLength={REFUSE_REASON_MAX} error={form.fieldError(field)} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={save} busy={form.pending} danger />
    </form>
  );
}

/**
 * Take back an approved penalty. The reason may be in any language (the server only asks for a
 * letter, d4b303e). A day-final penalty also picks what the day becomes.
 */
export function PenaltyRevokeDialog({
  open,
  onClose,
  title,
  dayFinal,
  previous,
  action,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  dayFinal: boolean;
  previous: PreviousFinal;
  action: (values: { revokeReason: string; attendanceAction: string; choose: boolean }) => Promise<ActionResult>;
}) {
  return (
    <FormDialog open={open} title={title} onClose={onClose}>
      {open ? <PenaltyRevokeForm dayFinal={dayFinal} previous={previous} action={action} onDone={onClose} /> : null}
    </FormDialog>
  );
}

function PenaltyRevokeForm({
  dayFinal,
  previous,
  action,
  onDone,
}: {
  dayFinal: boolean;
  previous: PreviousFinal;
  action: (values: { revokeReason: string; attendanceAction: string; choose: boolean }) => Promise<ActionResult>;
  onDone: () => void;
}) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const choose = dayFinal && previous.exists;
  const form = useServerForm(penaltyRevokeSchema(choose));
  const [reason, setReason] = useState("");
  const previousText = previous.label || (previous.amount ? formatKwd(previous.amount, intlLocale) : t("time.revoke.previousUnknown"));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => action({ revokeReason: values.revokeReason, attendanceAction: String(values.attendanceAction ?? "approve"), choose: dayFinal }),
        (result) => {
          toast.success(result.message ?? t("pay.penalties.revoked"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg">{t("pay.penalties.revokeIntro")}</p>
      {choose ? (
        <RadioGroup
          name="attendanceAction"
          legend={t("time.revoke.choice")}
          error={form.fieldError("attendanceAction")}
          options={[
            { value: "approve", label: t("time.revoke.approve"), help: t("time.revoke.approveHelp") },
            { value: "keep_previous", label: t("time.revoke.keepPrevious"), help: t("time.revoke.keepPreviousHelp", { previous: previousText }) },
          ]}
        />
      ) : dayFinal ? (
        <>
          <input type="hidden" name="attendanceAction" value="approve" />
          <Notice kind="info">{t("time.revoke.noPrevious")}</Notice>
        </>
      ) : null}
      <TextArea
        name="revokeReason"
        label={t("time.common.reason")}
        help={t("pay.penalties.revokeReasonHelp", { max: REFUSE_REASON_MAX })}
        maxLength={REFUSE_REASON_MAX}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        error={form.fieldError("revokeReason")}
      />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.keep")} save={t("pay.penalties.revoke")} busy={form.pending} danger />
    </form>
  );
}
