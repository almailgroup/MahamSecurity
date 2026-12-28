"use client";

import { Building2, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { DialogButtons } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type DataColumn } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, Switch } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { ActionError } from "@/lib/action-result";
import { SELFIE_LIMITS, SELFIE_NUMBERS, selfieDefaultsSchema, selfieOverrideSchema, type SelfieDefaults, type SelfieNumber, type SelfieOverride, type SelfieSettings } from "@/lib/setup/selfie";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import { removeSelfieSite, saveSelfieDefaults, saveSelfieSite } from "@/server/actions/setup-settings";

import { NumberBox, useDuration, useSays } from "./parts";

/** The four numbers, each with its unit and what it does. */
function SelfieNumbers({ values, fieldError }: { values: Record<SelfieNumber, number | null>; fieldError: (name: string) => string | undefined }) {
  const { t } = useI18n();
  const says = useSays();
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {SELFIE_NUMBERS.map((number) => (
        <NumberBox
          key={number}
          name={number}
          label={t(`setup.selfie.fields.${number}.label`)}
          unit={number === "count" ? "reminders" : "minutes"}
          defaultValue={values[number] && values[number] >= SELFIE_LIMITS[number].min ? values[number] : null}
          min={SELFIE_LIMITS[number].min}
          max={SELFIE_LIMITS[number].max}
          says={number === "count" ? () => t("setup.selfie.fields.count.says") : says(`setup.selfie.fields.${number}.says`)}
          error={fieldError(number)}
        />
      ))}
    </div>
  );
}

/** "Each employee gets 3 selfie reminders during each shift." and the three times. */
function useSelfieText() {
  const { t } = useI18n();
  const duration = useDuration();
  return {
    summary: (enabled: boolean, count: number) => (enabled ? t("setup.selfie.onSays", { count }) : t("setup.selfie.offSays")),
    details: (values: Record<SelfieNumber, number>) =>
      t("setup.selfie.sites.details", { timeout: duration(values.timeout), warning: duration(values.warning), cooldown: duration(values.cooldown) }),
  };
}

function DefaultsSection({ defaults, canEdit }: { defaults: SelfieDefaults; canEdit: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const text = useSelfieText();
  const duration = useDuration();
  const form = useServerForm(selfieDefaultsSchema);
  const [enabled, setEnabled] = useState(defaults.enabled);
  const [count, setCount] = useState<number | null>(defaults.values.count || null);
  if (!canEdit) {
    return (
      <Section id="selfie-defaults" title={t("setup.selfie.defaults.title")} description={t("setup.selfie.defaults.description")}>
        <p className="text-body font-semibold text-fg">{text.summary(defaults.enabled, defaults.values.count)}</p>
        {defaults.enabled ? (
          <dl className="flex flex-col gap-4">
            {SELFIE_NUMBERS.filter((number) => number !== "count").map((number) => (
              <div key={number} className="flex flex-col gap-1">
                <dt className="text-body font-semibold text-fg">{t(`setup.selfie.fields.${number}.label`)}</dt>
                <dd className="text-body text-fg-muted">{t(`setup.selfie.fields.${number}.says`, { duration: duration(defaults.values[number]) })}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </Section>
    );
  }
  return (
    <Section id="selfie-defaults" title={t("setup.selfie.defaults.title")} description={t("setup.selfie.defaults.description")}>
      <form
        noValidate
        onChange={(event) => {
          form.handleChange(event);
          const target = event.target;
          if (target instanceof HTMLInputElement && target.name === "count") setCount(/^\d{1,6}$/.test(target.value) ? Number(target.value) : null);
        }}
        onSubmit={form.submit(
          (values) => saveSelfieDefaults(values),
          (result) => toast.success(result.message ?? t("setup.selfie.saved")),
        )}
        className="flex flex-col gap-5"
      >
        <Switch name="enabled" label={t("setup.selfie.enabled")} help={text.summary(enabled, count ?? 0)} checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
        {enabled ? <SelfieNumbers values={defaults.values} fieldError={form.fieldError} /> : null}
        <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
        <ButtonRow>
          <Button type="submit" busy={form.pending}>
            {t("setup.selfie.defaults.save")}
          </Button>
        </ButtonRow>
      </form>
    </Section>
  );
}

/** Add or change one site's own settings. Adding starts from the company settings, like the old page. */
function SiteDialog({
  open,
  site,
  defaults,
  choices,
  onClose,
}: {
  open: boolean;
  site: SelfieOverride | null;
  defaults: SelfieDefaults;
  choices: { value: string; label: string }[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <FormDialog open={open} title={site ? t("setup.selfie.sites.changeTitle", { site: site.siteName }) : t("setup.selfie.sites.addTitle")} onClose={onClose}>
      {open ? <SiteForm site={site} defaults={defaults} choices={choices} onDone={onClose} /> : null}
    </FormDialog>
  );
}

function SiteForm({ site, defaults, choices, onDone }: { site: SelfieOverride | null; defaults: SelfieDefaults; choices: { value: string; label: string }[]; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(selfieOverrideSchema);
  const [enabled, setEnabled] = useState(site?.enabled ?? defaults.enabled);
  const start = Object.fromEntries(SELFIE_NUMBERS.map((number) => [number, site?.values[number] ?? defaults.values[number]])) as Record<SelfieNumber, number | null>;
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveSelfieSite(values),
        (result) => {
          toast.success(result.message ?? t("setup.selfie.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      {site ? (
        <input type="hidden" name="siteId" value={site.siteId} />
      ) : (
        <Select name="siteId" label={t("setup.selfie.sites.site")} defaultValue="" placeholder={t("setup.selfie.sites.chooseSite")} options={choices} error={form.fieldError("siteId")} />
      )}
      <Switch name="enabled" label={t("setup.selfie.enabled")} checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
      {enabled ? <SelfieNumbers values={start} fieldError={form.fieldError} /> : <p className="text-body text-fg-muted">{t("setup.selfie.sites.off")}</p>}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("setup.selfie.sites.save")} busy={form.pending} />
    </form>
  );
}

export function SelfieSettingsView({ settings, canEdit }: { settings: SelfieSettings; canEdit: boolean }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const text = useSelfieText();
  const [dialog, setDialog] = useState<{ site: SelfieOverride | null } | null>(null);
  const [removing, setRemoving] = useState<SelfieOverride | "all" | null>(null);
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [busy, startBusy] = useTransition();
  const used = new Set(settings.overrides.map((entry) => entry.siteId));
  const choices = settings.sites.filter((site) => !used.has(site.value));
  const remove = () =>
    startBusy(async () => {
      if (!removing) return;
      setProblem(null);
      const result = await removeSelfieSite(removing === "all" ? { all: true } : { siteId: removing.siteId });
      setRemoving(null);
      if (!result.ok) {
        if (result.error.kind === "signedOut") return goToSignIn(locale);
        return setProblem(result.error);
      }
      toast.success(result.message ?? t("setup.selfie.siteRemoved"));
    });
  const status = (row: SelfieOverride) => {
    const on = row.enabled ?? settings.defaults.enabled;
    const values = Object.fromEntries(SELFIE_NUMBERS.map((number) => [number, row.values[number] ?? settings.defaults.values[number]])) as Record<SelfieNumber, number>;
    return (
      <span className="flex min-w-48 flex-col gap-1">
        <span className="font-semibold">{row.enabled === null ? t("setup.selfie.sites.same") : on ? t("setup.selfie.sites.on", { count: values.count }) : t("setup.selfie.sites.off")}</span>
        {on ? <span className="text-label text-fg-muted">{text.details(values)}</span> : null}
      </span>
    );
  };
  const columns: DataColumn<SelfieOverride>[] = [
    { key: "site", header: t("setup.selfie.sites.site"), primary: true, cell: (row) => <bdi>{row.siteName}</bdi> },
    { key: "status", header: t("setup.selfie.sites.status"), cell: status },
  ];
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-fg-muted">{t("setup.selfie.intro")}</p>
      {canEdit ? null : <Notice kind="info">{t("setup.settings.readOnly")}</Notice>}
      <DefaultsSection defaults={settings.defaults} canEdit={canEdit} />
      <Section id="selfie-sites" title={t("setup.selfie.sites.title")} description={t("setup.selfie.sites.description")}>
        {canEdit ? (
          <ButtonRow>
            {choices.length > 0 ? (
              <Button icon={Plus} variant="secondary" onClick={() => setDialog({ site: null })}>
                {t("setup.selfie.sites.add")}
              </Button>
            ) : null}
            {settings.overrides.length > 1 ? (
              <Button icon={Trash2} variant="ghost" onClick={() => setRemoving("all")}>
                {t("setup.selfie.sites.removeAll")}
              </Button>
            ) : null}
          </ButtonRow>
        ) : null}
        {canEdit && choices.length === 0 && settings.sites.length > 0 ? <p className="text-body text-fg-muted">{t("setup.selfie.sites.noneLeft")}</p> : null}
        <FormProblem problem={problem} />
        {settings.overrides.length === 0 ? (
          <EmptyState icon={Building2}>{t("setup.selfie.sites.empty")}</EmptyState>
        ) : (
          <DataList
            rows={settings.overrides}
            rowKey={(row) => row.siteId}
            caption={t("setup.selfie.sites.title")}
            columns={columns}
            actions={
              canEdit
                ? [
                    { label: t("setup.selfie.sites.change"), icon: Pencil, accessibleLabel: (row) => t("setup.selfie.sites.changeLabel", { site: row.siteName }), onClick: (row) => setDialog({ site: row }) },
                    { label: t("setup.selfie.sites.remove"), icon: Undo2, accessibleLabel: (row) => t("setup.selfie.sites.removeLabel", { site: row.siteName }), onClick: (row) => setRemoving(row) },
                  ]
                : []
            }
          />
        )}
      </Section>
      <SiteDialog open={dialog !== null} site={dialog?.site ?? null} defaults={settings.defaults} choices={choices} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={removing !== null}
        title={removing === "all" ? t("setup.selfie.sites.removeAllTitle") : removing ? t("setup.selfie.sites.removeTitle", { site: removing.siteName }) : ""}
        message={removing === "all" ? t("setup.selfie.sites.removeAllMessage", { count: settings.overrides.length }) : removing ? t("setup.selfie.sites.removeMessage", { site: removing.siteName }) : ""}
        confirmLabel={removing === "all" ? t("setup.selfie.sites.removeAllConfirm") : t("setup.selfie.sites.removeConfirm")}
        cancelLabel={t("setup.selfie.sites.keep")}
        busy={busy}
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
