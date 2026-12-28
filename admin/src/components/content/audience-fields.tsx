"use client";

import { ListChecks } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox, FieldError, RadioGroup, SearchField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { cleanSearch } from "@/lib/companies/list";
import { ALL_ROLES, AUDIENCES, isAudience, type Audience, type AudienceScope, type AudienceValue, type RoleChoice } from "@/lib/content/audience";

/** A company's sites, site supervisors and employees to choose from (null: the list could not be loaded). */
export type PeopleChoices = Partial<Record<Exclude<Audience, "company">, { value: string; label: string }[] | null>>;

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
  scope = "admin",
  people,
}: {
  idBase: string;
  value: AudienceValue;
  onChange: (value: AudienceValue) => void;
  /** null: the role list could not be loaded. */
  roles: RoleChoice[] | null;
  mode: "post" | "send";
  /** On edit the kind of account stays as it was (the server keeps it). */
  fixed?: boolean;
  errors: { audience?: string; owner?: string; people?: string };
  /** "company": a company sends to its own staff roles, sites, site supervisors or employees (C6). */
  scope?: AudienceScope;
  /** Company sends: the people to pick for each kind of account. */
  people?: PeopleChoices;
}) {
  const { t } = useI18n();
  const company = scope === "company";
  // Words of the company's own audience (C6) or of Admin's audience in every company.
  const words = (key: string) => (company ? t(`companyComms.audience.${key}` as MessageKey) : t(`content.audience.${key}` as MessageKey));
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
          <p className="text-body font-semibold text-fg">{words(value.audience)}</p>
          <p className="text-caption text-fg-muted">{words("fixed")}</p>
        </div>
      ) : (
        <RadioGroup
          name={`${idBase}-audience`}
          // The section heading above already asks "Who should get this?".
          legend={<span className="sr-only">{t("content.audience.legend")}</span>}
          error={errors.audience}
          value={value.audience}
          onValueChange={(next) => onChange({ ...value, audience: isAudience(next) ? next : "", ...(company ? { people: [] } : {}) })}
          options={AUDIENCES.map((audience) => ({
            value: audience,
            label: words(audience),
            help: words(`${audience}Help${company && mode === "send" ? "Send" : ""}`),
          }))}
        />
      )}

      {value.audience === "company" ? (
        <fieldset className="flex flex-col gap-1 rounded-card border border-outline bg-surface-muted p-4">
          <legend className="px-1 text-label font-semibold text-fg">{words("companyPart")}</legend>
          {company ? null : (
            <Checkbox
              id={`${idBase}-owner`}
              label={t("content.audience.owner")}
              help={t("content.audience.ownerHelp")}
              checked={value.owner}
              onChange={(event) => onChange({ ...value, owner: event.target.checked })}
              aria-invalid={errors.owner ? true : undefined}
            />
          )}
          <div className={company ? "flex flex-col gap-1" : "mt-2 flex flex-col gap-1"}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p id={company ? `${idBase}-owner` : undefined} tabIndex={company ? -1 : undefined} className="text-label font-medium text-fg">
                {words("roles")}
              </p>
              {mode === "send" && list.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  icon={ListChecks}
                  onClick={() => onChange({ ...value, roles: list.map((role) => role.code) })}
                >
                  {words("chooseAll")}
                </Button>
              ) : null}
            </div>
            {roles === null ? <Notice kind="error">{words("rolesFailed")}</Notice> : null}
            {roles !== null && list.length === 0 ? <p className="text-caption text-fg-muted">{words("noRoles")}</p> : null}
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

      {company && people && value.audience && value.audience !== "company" ? (
        <PeoplePicker
          idBase={idBase}
          audience={value.audience}
          choices={people[value.audience]}
          chosen={value.people ?? []}
          onChange={(next) => onChange({ ...value, people: next })}
          error={errors.people}
        />
      ) : null}
    </div>
  );
}

/** A company's sites, site supervisors or employees as ticks, with a search when the list is long. */
function PeoplePicker({
  idBase,
  audience,
  choices,
  chosen,
  onChange,
  error,
}: {
  idBase: string;
  audience: Exclude<Audience, "company">;
  choices: { value: string; label: string }[] | null | undefined;
  chosen: string[];
  onChange: (next: string[]) => void;
  error?: string;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const list = choices ?? [];
  const needle = cleanSearch(search).toLowerCase();
  const shown = needle ? list.filter((entry) => entry.label.toLowerCase().includes(needle)) : list;
  const toggle = (id: string, on: boolean) => onChange(on ? [...chosen.filter((entry) => entry !== id), id] : chosen.filter((entry) => entry !== id));
  return (
    <fieldset className="flex flex-col gap-2 rounded-card border border-outline bg-surface-muted p-4" aria-describedby={error ? `${idBase}-people-error` : undefined}>
      <legend className="px-1 text-label font-semibold text-fg">{t(`companyComms.audience.pick.${audience}` as MessageKey)}</legend>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${idBase}-people`} tabIndex={-1} className="text-caption text-fg-muted">
          {t("companyComms.audience.chosen", { count: chosen.length })}
        </p>
        {list.length > 0 ? (
          <Button type="button" variant="ghost" size="md" icon={ListChecks} onClick={() => onChange(list.map((entry) => entry.value))}>
            {t("companyComms.audience.tickAll")}
          </Button>
        ) : null}
      </div>
      {choices === null ? <Notice kind="error">{t("companyComms.audience.peopleFailed")}</Notice> : null}
      {choices !== null && list.length === 0 ? <p className="text-caption text-fg-muted">{t(`companyComms.audience.none.${audience}` as MessageKey)}</p> : null}
      {list.length > 8 ? <SearchField label={t("companyComms.audience.search")} value={search} onValueChange={setSearch} autoComplete="off" /> : null}
      {needle && shown.length === 0 ? <p className="text-caption text-fg-muted">{t("companyComms.audience.noMatch")}</p> : null}
      <div className="grid max-h-96 gap-x-6 overflow-y-auto sm:grid-cols-2">
        {shown.map((entry) => (
          <Checkbox key={entry.value} label={<bdi>{entry.label}</bdi>} checked={chosen.includes(entry.value)} onChange={(event) => toggle(entry.value, event.target.checked)} />
        ))}
      </div>
      <FieldError id={`${idBase}-people-error`}>{error}</FieldError>
    </fieldset>
  );
}
