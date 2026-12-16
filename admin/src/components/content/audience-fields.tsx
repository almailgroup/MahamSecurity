"use client";

import { ListChecks } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox, FieldError, RadioGroup } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useI18n } from "@/i18n/client";
import { ALL_ROLES, AUDIENCES, isAudience, type AudienceValue, type RoleChoice } from "@/lib/content/audience";

/**
 * "Who should get this?": one kind of account in every company (the only targeting the server
 * offers the platform owner and sub admins). For companies: the owners, roles, or both.
 * News, announcements and policies can also pick "every role, also roles added later".
 */
export function AudienceFields({
  idBase,
  value,
  onChange,
  roles,
  mode,
  fixed = false,
  errors,
}: {
  idBase: string;
  value: AudienceValue;
  onChange: (value: AudienceValue) => void;
  /** null: the role list could not be loaded. */
  roles: RoleChoice[] | null;
  mode: "post" | "send";
  /** On edit the kind of account stays as it was (the server keeps it). */
  fixed?: boolean;
  errors: { audience?: string; owner?: string };
}) {
  const { t } = useI18n();
  const everyRole = value.roles.includes(ALL_ROLES);
  const list = roles ?? [];
  // Roles the item has that are not in today's list still show, so saving keeps them.
  const extra = value.roles.filter((code) => code !== ALL_ROLES && !list.some((role) => role.code === code));
  const choices = [...list, ...extra.map((code) => ({ code, name: code, active: true }))];

  const toggleRole = (code: string, on: boolean) => {
    const next = on ? [...value.roles.filter((entry) => entry !== code), code] : value.roles.filter((entry) => entry !== code);
    onChange({ ...value, roles: next });
  };

  return (
    <div className="flex flex-col gap-4">
      {fixed && value.audience ? (
        <div className="flex flex-col gap-2">
          <p className="text-body font-semibold text-fg">{t(`content.audience.${value.audience}`)}</p>
          <p className="text-caption text-fg-muted">{t("content.audience.fixed")}</p>
        </div>
      ) : (
        <RadioGroup
          name={`${idBase}-audience`}
          // The section heading above already asks "Who should get this?".
          legend={<span className="sr-only">{t("content.audience.legend")}</span>}
          error={errors.audience}
          value={value.audience}
          onValueChange={(next) => onChange({ ...value, audience: isAudience(next) ? next : "" })}
          options={AUDIENCES.map((audience) => ({
            value: audience,
            label: t(`content.audience.${audience}`),
            help: t(`content.audience.${audience}Help`),
          }))}
        />
      )}

      {value.audience === "company" ? (
        <fieldset className="flex flex-col gap-1 rounded-card border border-outline bg-surface-muted p-4">
          <legend className="px-1 text-label font-semibold text-fg">{t("content.audience.companyPart")}</legend>
          <Checkbox
            id={`${idBase}-owner`}
            label={t("content.audience.owner")}
            help={t("content.audience.ownerHelp")}
            checked={value.owner}
            onChange={(event) => onChange({ ...value, owner: event.target.checked })}
            aria-invalid={errors.owner ? true : undefined}
          />
          <div className="mt-2 flex flex-col gap-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-label font-medium text-fg">{t("content.audience.roles")}</p>
              {mode === "send" && list.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  icon={ListChecks}
                  onClick={() => onChange({ ...value, roles: list.map((role) => role.code) })}
                >
                  {t("content.audience.chooseAll")}
                </Button>
              ) : null}
            </div>
            {roles === null ? <Notice kind="error">{t("content.audience.rolesFailed")}</Notice> : null}
            {roles !== null && list.length === 0 ? <p className="text-caption text-fg-muted">{t("content.audience.noRoles")}</p> : null}
            {mode === "post" ? (
              <Checkbox
                label={t("content.audience.allRoles")}
                checked={everyRole}
                onChange={(event) => onChange({ ...value, roles: event.target.checked ? [ALL_ROLES] : [] })}
              />
            ) : null}
            {!everyRole ? (
              <div className="grid gap-x-6 sm:grid-cols-2">
                {choices.map((role) => (
                  <Checkbox
                    key={role.code}
                    label={<bdi>{role.name}</bdi>}
                    checked={value.roles.includes(role.code)}
                    onChange={(event) => toggleRole(role.code, event.target.checked)}
                  />
                ))}
              </div>
            ) : null}
          </div>
          <FieldError>{errors.owner}</FieldError>
        </fieldset>
      ) : null}
    </div>
  );
}
