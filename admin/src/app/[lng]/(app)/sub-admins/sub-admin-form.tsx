"use client";

import { Check, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { MobileFields } from "@/components/account/mobile-fields";
import { PasswordChecklist } from "@/components/account/password-checklist";
import { TeamLink } from "@/components/team/team-link";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { PasswordField, RadioGroup, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { splitMobile } from "@/lib/phone";
import { addSubAdminSchema, editSubAdminSchema, NAME_MAX } from "@/lib/team/sub-admins";
import { useServerForm } from "@/lib/use-server-form";
import { addSubAdmin, updateSubAdmin } from "@/server/actions/sub-admins";

/** A role to choose, with one plain sentence about what it allows. */
export type RoleChoice = { id: string; name: string; active: boolean; summary: string };

type Person = { id: string; name: string; email: string; mobile: string; roleId: string; roleName: string };

/**
 * Add or edit a sub admin, on its own page: name, email, mobile, (password,) role. After saving,
 * the page goes back to where the person came from and says so in a toast.
 */
export function SubAdminForm({
  person,
  roles,
  self,
  backHref,
  createRoleHref,
}: {
  /** Absent when adding. */
  person?: Person;
  roles: RoleChoice[] | null;
  /** The signed-in person edits their own account: the role is shown, not offered. */
  self: boolean;
  backHref: string;
  /** Where to make a role when there is none (only when allowed). */
  createRoleHref: string | null;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const adding = !person;
  const form = useServerForm(adding ? addSubAdminSchema : editSubAdminSchema);
  const [password, setPassword] = useState("");
  const phone = person ? splitMobile(person.mobile) : null;

  const options = (roles ?? []).map((role) => ({
    value: role.id,
    label: role.active ? role.name : `${role.name} (${t("subAdmins.status.off")})`,
    help: role.active ? role.summary : `${t("subAdmins.form.roleOff")} ${role.summary}`,
  }));
  // A role that is not in the list any more (deleted) is not offered; the person must pick one.
  const current = person && options.some((option) => option.value === person.roleId) ? person.roleId : undefined;

  const onSubmit = form.submit(
    (values) => (adding ? addSubAdmin(values) : updateSubAdmin({ ...values, id: person.id })),
    (result) => {
      if (result.message) toast.success(result.message);
      router.push(backHref);
    },
  );

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      onChange={form.handleChange}
      className="flex max-w-2xl flex-col gap-6 rounded-card border border-outline bg-surface p-5 sm:p-6"
    >
      <TextField
        name="name"
        label={t("subAdmins.form.name")}
        help={t("subAdmins.form.nameHelp")}
        error={form.fieldError("name")}
        defaultValue={person?.name}
        autoComplete="off"
        maxLength={NAME_MAX + 10}
        autoFocus={adding}
      />
      <TextField
        name="email"
        type="email"
        label={t("subAdmins.form.email")}
        error={form.fieldError("email")}
        defaultValue={person?.email}
        autoComplete="off"
        dir="ltr"
        maxLength={200}
      />
      <MobileFields
        label={t("subAdmins.form.mobile")}
        dialError={form.fieldError("dial")}
        mobileError={form.fieldError("mobile")}
        defaultDial={phone?.dial}
        defaultDigits={phone?.digits}
      />
      {adding ? (
        <div className="flex flex-col gap-3">
          <PasswordField
            name="password"
            label={t("subAdmins.form.password")}
            help={t("subAdmins.form.passwordHelp")}
            error={form.fieldError("password")}
            autoComplete="new-password"
            dir="ltr"
            maxLength={20}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <PasswordChecklist value={password} />
        </div>
      ) : null}

      {self ? (
        <>
          <input type="hidden" name="roleId" value={person?.roleId ?? ""} />
          <Notice>{t("subAdmins.form.ownRole", { role: person?.roleName || t("subAdmins.list.noRole") })}</Notice>
        </>
      ) : roles === null ? (
        <Notice kind="error">{t("roles.list.loadFailed")}</Notice>
      ) : options.length === 0 ? (
        <Notice
          kind="error"
          action={createRoleHref ? <TeamLink href={createRoleHref} icon="roles" variant="secondary" size="md">{t("subAdmins.form.createRole")}</TeamLink> : null}
        >
          {t("subAdmins.form.noRoles")}
        </Notice>
      ) : (
        <RadioGroup
          name="roleId"
          legend={t("subAdmins.form.role")}
          help={t("subAdmins.form.roleHelp")}
          error={form.fieldError("roleId")}
          options={options}
          defaultValue={current}
        />
      )}

      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />

      <ButtonRow>
        <Button type="submit" size="lg" icon={adding ? UserPlus : Check} busy={form.pending}>
          {adding ? t("subAdmins.form.save") : t("subAdmins.form.saveChanges")}
        </Button>
        <TeamLink href={backHref} variant="secondary">
          {t("subAdmins.form.cancel")}
        </TeamLink>
      </ButtonRow>
    </form>
  );
}
