"use client";

import { ExternalLink, ImageIcon, MapPin } from "lucide-react";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DateField, RadioGroup, Select, TextArea, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ActionResult } from "@/lib/action-result";
import { formatKwd } from "@/lib/companies/format";
import { mapHref } from "@/lib/time/format";
import type { Label } from "@/lib/time/labels";
import type { Option, PenaltyOption, Place, PreviousFinal } from "@/lib/time/model";
import { LATIN_LETTER, REASON_MAX, revokeSchema } from "@/lib/time/schemas";
import { useServerForm } from "@/lib/use-server-form";

/** A status as words with a coloured dot. */
export function Status({ label }: { label: Label }) {
  const { t } = useI18n();
  return <StatusBadge tone={label.tone}>{t(label.key)}</StatusBadge>;
}

/** A stored photo (selfie, peer check): a link that opens it full size in a new tab, with a small preview. */
export function Picture({ src, label }: { src: string | null; label: string }) {
  const { t } = useI18n();
  if (!src) return <span className="text-body text-fg-muted">{t("time.common.noPhoto")}</span>;
  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-3 rounded-control border border-outline px-3 py-2 text-body font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a stored file on the storage, any size */}
      <img src={src} alt="" className="size-12 flex-none rounded-control object-cover" loading="lazy" />
      <span className="inline-flex items-center gap-1.5">
        <ImageIcon aria-hidden="true" className="size-4 flex-none" />
        {label}
      </span>
      <span className="sr-only">{t("panel.menu.newTab")}</span>
    </a>
  );
}

/** Where a check-in happened: the address and a map link (new tab). */
export function PlaceLink({ place }: { place: Pick<Place, "lat" | "lng"> & { address?: string } }) {
  const { t } = useI18n();
  return (
    <span className="flex flex-col gap-1">
      {place.address ? <bdi className="text-body text-fg">{place.address}</bdi> : null}
      <a
        href={mapHref(place.lat, place.lng)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 text-body font-medium text-brand underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <MapPin aria-hidden="true" className="size-4 flex-none" />
        {t("time.common.openMap")}
        <ExternalLink aria-hidden="true" className="size-4 flex-none rtl:-scale-x-100" />
        <span className="sr-only">{t("panel.menu.newTab")}</span>
      </a>
    </span>
  );
}

/** From and to days for a list's filters. */
export function DateRange({
  from,
  to,
  onChange,
  fromLabel,
  toLabel,
}: {
  from: string;
  to: string;
  onChange: (changes: { from?: string; to?: string }) => void;
  fromLabel?: string;
  toLabel?: string;
}) {
  const { t } = useI18n();
  return (
    <>
      <DateField label={fromLabel ?? t("time.filters.from")} value={from} max={to || undefined} onChange={(event) => onChange({ from: event.target.value })} />
      <DateField label={toLabel ?? t("time.filters.to")} value={to} min={from || undefined} onChange={(event) => onChange({ to: event.target.value })} />
    </>
  );
}

/** A site filter; hidden when the sites could not be loaded (they are optional). */
export function SiteFilter({ sites, value, onChange }: { sites: Option[] | null; value: string; onChange: (site: string) => void }) {
  const { t } = useI18n();
  if (!sites) return null;
  return (
    <Select
      label={t("time.filters.site")}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      options={[{ value: "", label: t("time.filters.allSites") }, ...sites]}
    />
  );
}

/** Penalty option and amount: choosing an option fills its amount, which can still be changed. */
export function PenaltyFields({
  options,
  optionName,
  amountName,
  optionError,
  amountError,
}: {
  options: PenaltyOption[] | null;
  optionName: string;
  amountName: string;
  optionError?: string;
  amountError?: string;
}) {
  const { t, intlLocale } = useI18n();
  const [amount, setAmount] = useState("");
  return (
    <div className="flex flex-col gap-5">
      {options === null ? <Notice kind="error">{t("time.penalty.optionsFailed")}</Notice> : null}
      <Select
        name={optionName}
        label={t("time.penalty.option")}
        placeholder={t("time.penalty.optionPlaceholder")}
        options={(options ?? []).map((option) => ({
          value: option.id,
          label: option.amount ? `${option.title} (${formatKwd(option.amount, intlLocale)})` : option.title,
        }))}
        onChange={(event) => {
          const chosen = options?.find((option) => option.id === event.target.value);
          if (chosen?.amount) setAmount(String(chosen.amount));
        }}
        error={optionError}
      />
      <TextField
        name={amountName}
        label={t("time.penalty.amount")}
        help={t("time.penalty.amountHelp")}
        inputMode="decimal"
        dir="ltr"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        error={amountError}
      />
    </div>
  );
}

/** Buttons at the end of a dialog form: the safe choice first. */
export function DialogButtons({ onCancel, cancel, save, busy, danger }: { onCancel: () => void; cancel: string; save: string; busy: boolean; danger?: boolean }) {
  return (
    <ButtonRow>
      <Button type="button" variant="secondary" size="lg" onClick={onCancel}>
        {cancel}
      </Button>
      <Button type="submit" variant={danger ? "danger" : "primary"} size="lg" busy={busy}>
        {save}
      </Button>
    </ButtonRow>
  );
}

/**
 * Take back a day's final outcome (approvals, manual entries, selfie requests). The reason needs a
 * Latin letter, or the server refuses it: the form says so before sending. When the day had an
 * earlier outcome, the person picks what the day becomes.
 */
export function RevokeDialog({
  open,
  onClose,
  title,
  previous,
  action,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  previous: PreviousFinal;
  action: (values: { revokeReason: string; attendanceAction: string; choose: boolean }) => Promise<ActionResult>;
}) {
  return (
    <FormDialog open={open} title={title} onClose={onClose}>
      <RevokeForm previous={previous} action={action} onDone={onClose} />
    </FormDialog>
  );
}

function RevokeForm({
  previous,
  action,
  onDone,
}: {
  previous: PreviousFinal;
  action: (values: { revokeReason: string; attendanceAction: string; choose: boolean }) => Promise<ActionResult>;
  onDone: () => void;
}) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const choose = previous.exists;
  const form = useServerForm(revokeSchema(choose));
  const [reason, setReason] = useState("");
  const noLatin = reason.trim() !== "" && !LATIN_LETTER.test(reason);
  const previousText = previous.label || (previous.amount ? formatKwd(previous.amount, intlLocale) : t("time.revoke.previousUnknown"));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => action({ ...values, choose }),
        (result) => {
          toast.success(result.message ?? t("time.revoke.done"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg">{t("time.revoke.intro")}</p>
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
      ) : (
        <>
          <input type="hidden" name="attendanceAction" value="approve" />
          <Notice kind="info">{t("time.revoke.noPrevious")}</Notice>
        </>
      )}
      <TextArea
        name="revokeReason"
        label={t("time.revoke.reason")}
        help={t("time.revoke.reasonHelp", { max: REASON_MAX })}
        maxLength={REASON_MAX}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        error={form.fieldError("revokeReason")}
      />
      {noLatin && !form.fieldError("revokeReason") ? <Notice kind="info">{t("time.errors.revokeReasonLatin")}</Notice> : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.revoke.cancel")} save={t("time.revoke.confirm")} busy={form.pending} danger />
    </form>
  );
}
