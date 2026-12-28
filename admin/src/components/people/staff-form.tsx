"use client";

import { Check, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { MobileFields } from "@/components/account/mobile-fields";
import { PasswordChecklist } from "@/components/account/password-checklist";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { PasswordField, RadioGroup, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { splitMobile } from "@/lib/phone";
import { addSubAdminSchema, editSubAdminSchema, NAME_MAX } from "@/lib/team/sub-admins";
import { useServerForm } from "@/lib/use-server-form";
import { addStaff, editStaff } from "@/server/actions/people-staff";

import { PeopleLink } from "./parts";

export type StaffRoleChoice = { id: string; name: string; active: boolean; summary: string };

/**
 * Add or edit a staff account (the old "Member list"): name, email, mobile, (password,) role.
 * Your own account keeps its role: it is shown, not offered.
 */
export function StaffForm({
  person,
  roles,
  self,
  backHref,
  createRoleHref,
}: {
  person?: { id: string; name: string; email: string; mobile: string; roleId: string; roleName: string };
  roles: StaffRoleChoice[] | null;
  self: boolean;
  backHref: string;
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
    label: role.active ? role.name : `${role.name} (${t("companyPeople.status.off")})`,
    help: role.active ? role.summary : `${t("companyPeople.staff.roleOff")} ${role.summary}`,
  }));
  const current = person && options.some((option) => option.value === person.roleId) ? person.roleId : undefined;

  const onSubmit = form.submit(
    (values) => (adding ? addStaff(values) : editStaff({ ...values, id: person.id })),
    (result) => {
      if (result.message) toast.success(result.message);
      router.push(backHref);
    },
  );

  return (
    <form noValidate onSubmit={onSubmit} onChange={form.handleChange} className="flex max-w-2xl flex-col gap-6 rounded-card border border-outline bg-surface p-5 sm:p-6">
      <TextField
        name="name"
        label={t("companyPeople.form.name")}
        help={t("companyPeople.form.nameHelp")}
        error={form.fieldError("name")}
        defaultValue={person?.name}
        autoComplete="off"
        maxLength={NAME_MAX + 10}
        autoFocus={adding}
      />
      <TextField
        name="email"
        type="email"
        label={t("companyPeople.form.email")}
        help={t("companyPeople.staff.emailHelp")}
        error={form.fieldError("email")}
        defaultValue={person?.email}
        autoComplete="off"
        dir="ltr"
        maxLength={200}
      />
      <MobileFields
        label={t("companyPeople.form.mobile")}
        dialError={form.fieldError("dial")}
        mobileError={form.fieldError("mobile")}
        defaultDial={phone?.dial}
        defaultDigits={phone?.digits}
      />
      {adding ? (
        <div className="flex flex-col gap-3">
          <PasswordField
            name="password"
            label={t("companyPeople.form.password")}
            help={t("companyPeople.staff.passwordHelp")}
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
          <Notice>{t("companyPeople.staff.ownRole", { role: person?.roleName || t("companyPeople.staff.noRole") })}</Notice>
        </>
      ) : roles === null ? (
        <Notice kind="error">{t("companyPeople.roles.loadFailed")}</Notice>
      ) : options.length === 0 ? (
        <Notice
          kind="error"
          action={
            createRoleHref ? (
              <PeopleLink href={createRoleHref} icon="roles" variant="secondary" size="md">
                {t("companyPeople.roles.add")}
              </PeopleLink>
            ) : null
          }
        >
          {t("companyPeople.staff.noRoles")}
        </Notice>
      ) : (
        <RadioGroup
          name="roleId"
          legend={t("companyPeople.staff.role")}
          help={t("companyPeople.staff.roleHelp")}
          error={form.fieldError("roleId")}
          options={options}
          defaultValue={current}
        />
      )}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="submit" size="lg" icon={adding ? UserPlus : Check} busy={form.pending}>
          {adding ? t("companyPeople.staff.add") : t("companyPeople.form.saveChanges")}
        </Button>
        <PeopleLink href={backHref} variant="secondary">
          {t("common.cancel")}
        </PeopleLink>
      </ButtonRow>
    </form>
  );
}
