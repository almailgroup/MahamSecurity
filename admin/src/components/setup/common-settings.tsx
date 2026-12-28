"use client";

import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { RadioGroup, Switch } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { COMMON_GROUPS, COMMON_LIMITS, commonGroupSchema, employeeSettingsSchema, shownValue, type CommonGroup, type CommonSettings } from "@/lib/setup/common";
import { useServerForm } from "@/lib/use-server-form";
import { saveCommonGroup, saveEmployeeSettings } from "@/server/actions/setup-settings";

import { NumberBox, useDuration, useSays } from "./parts";

const GROUP_SCHEMAS = {
  attendance: commonGroupSchema("attendance"),
  escalation: commonGroupSchema("escalation"),
  reminders: commonGroupSchema("reminders"),
  tasks: commonGroupSchema("tasks"),
} as const;

/** One group of numbers with its own Save, or the values as sentences when the role cannot change them. */
function NumberGroup({ group, settings, canEdit }: { group: CommonGroup; settings: CommonSettings; canEdit: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const says = useSays();
  const duration = useDuration();
  const form = useServerForm(GROUP_SCHEMAS[group]);
  const fields = COMMON_GROUPS[group];
  const title = t(`setup.common.groups.${group}.title`);
  const description = t(`setup.common.groups.${group}.description`);
  if (!canEdit) {
    return (
      <Section id={`common-${group}`} title={title} description={description}>
        <dl className="flex flex-col gap-4">
          {fields.map((field) => (
            <div key={field} className="flex flex-col gap-1">
              <dt className="text-body font-semibold text-fg">{t(`setup.common.fields.${field}.label`)}</dt>
              <dd className="text-body text-fg-muted">{t(`setup.common.fields.${field}.says`, { duration: duration(shownValue(settings, field)) })}</dd>
            </div>
          ))}
        </dl>
      </Section>
    );
  }
  return (
    <Section id={`common-${group}`} title={title} description={description}>
      <form
        noValidate
        onChange={form.handleChange}
        onSubmit={form.submit(
          (values) => saveCommonGroup({ group, values }),
          (result) => toast.success(result.message ?? t("setup.common.saved")),
        )}
        className="flex flex-col gap-5"
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {fields.map((field) => (
            <NumberBox
              key={field}
              name={field}
              label={t(`setup.common.fields.${field}.label`)}
              defaultValue={shownValue(settings, field)}
              min={COMMON_LIMITS[field].min}
              max={COMMON_LIMITS[field].max}
              says={says(`setup.common.fields.${field}.says`)}
              error={form.fieldError(field)}
            />
          ))}
        </div>
        <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
        <ButtonRow>
          <Button type="submit" busy={form.pending}>
            {t(`setup.common.groups.${group}.save`)}
          </Button>
        </ButtonRow>
      </form>
    </Section>
  );
}

/** The two switches for the employees' app; changing asset return asks who it applies to. */
function EmployeeSettings({ settings, canEdit }: { settings: CommonSettings; canEdit: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const [assetReturn, setAssetReturn] = useState(settings.assetReturn);
  const [leavePolicy, setLeavePolicy] = useState(settings.leavePolicyVisible);
  const schema = useMemo(
    () =>
      employeeSettingsSchema.superRefine((values, ctx) => {
        if (values.assetReturn !== settings.assetReturn && !values.applyTo) ctx.addIssue({ code: "custom", path: ["applyTo"], message: "setup.common.employees.applyToNeeded" });
      }),
    [settings.assetReturn],
  );
  const form = useServerForm(schema);
  const changed = assetReturn !== settings.assetReturn;
  if (!canEdit) {
    return (
      <Section id="common-employees" title={t("setup.common.employees.title")} description={t("setup.common.employees.description")}>
        <dl className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <dt className="text-body font-semibold text-fg">{t("setup.common.employees.assetReturn")}</dt>
            <dd className="text-body text-fg-muted">{settings.assetReturn ? t("setup.common.employees.assetReturnOn") : t("setup.common.employees.assetReturnOff")}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-body font-semibold text-fg">{t("setup.common.employees.leavePolicy")}</dt>
            <dd className="text-body text-fg-muted">{settings.leavePolicyVisible ? t("setup.common.employees.leavePolicyOn") : t("setup.common.employees.leavePolicyOff")}</dd>
          </div>
        </dl>
      </Section>
    );
  }
  return (
    <Section id="common-employees" title={t("setup.common.employees.title")} description={t("setup.common.employees.description")}>
      <form
        noValidate
        onChange={form.handleChange}
        onSubmit={form.submit(
          (values) => saveEmployeeSettings(values),
          (result) => toast.success(result.message ?? t("setup.common.saved")),
        )}
        className="flex flex-col gap-5"
      >
        <Switch
          name="assetReturn"
          label={t("setup.common.employees.assetReturn")}
          help={assetReturn ? t("setup.common.employees.assetReturnOn") : t("setup.common.employees.assetReturnOff")}
          checked={assetReturn}
          onChange={(event) => setAssetReturn(event.target.checked)}
        />
        {changed ? (
          <RadioGroup
            name="applyTo"
            legend={t("setup.common.employees.applyTo")}
            error={form.fieldError("applyTo")}
            options={[
              { value: "all", label: t("setup.common.employees.applyAll"), help: t("setup.common.employees.applyAllHelp") },
              { value: "new", label: t("setup.common.employees.applyNew"), help: t("setup.common.employees.applyNewHelp") },
            ]}
          />
        ) : null}
        <Switch
          name="leavePolicyVisible"
          label={t("setup.common.employees.leavePolicy")}
          help={leavePolicy ? t("setup.common.employees.leavePolicyOn") : t("setup.common.employees.leavePolicyOff")}
          checked={leavePolicy}
          onChange={(event) => setLeavePolicy(event.target.checked)}
        />
        <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
        <ButtonRow>
          <Button type="submit" busy={form.pending}>
            {t("setup.common.employees.save")}
          </Button>
        </ButtonRow>
      </form>
    </Section>
  );
}

export function CommonSettingsView({ settings, canEdit }: { settings: CommonSettings; canEdit: boolean }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-fg-muted">{t("setup.common.intro")}</p>
      {canEdit ? null : <Notice kind="info">{t("setup.settings.readOnly")}</Notice>}
      <NumberGroup group="attendance" settings={settings} canEdit={canEdit} />
      <NumberGroup group="escalation" settings={settings} canEdit={canEdit} />
      <EmployeeSettings settings={settings} canEdit={canEdit} />
      <details className="group flex flex-col gap-6 rounded-card border border-outline bg-surface-muted">
        <summary className="flex min-h-control-lg cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 py-3 text-body font-semibold text-fg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus sm:px-6 [&::-webkit-details-marker]:hidden">
          <span className="flex flex-col gap-1">
            <span>{t("setup.common.advanced")}</span>
            <span className="text-label font-normal text-fg-muted">{t("setup.common.advancedHelp")}</span>
          </span>
          <ChevronDown aria-hidden="true" className="size-5 flex-none transition-transform group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-6 p-3 pt-0 sm:p-4 sm:pt-0">
          <NumberGroup group="reminders" settings={settings} canEdit={canEdit} />
          <NumberGroup group="tasks" settings={settings} canEdit={canEdit} />
        </div>
      </details>
    </div>
  );
}
