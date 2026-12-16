"use client";

import { CalendarClock, KeyRound, Pencil, Power, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ChangeUserPasswordDialog } from "@/components/account/ChangeUserPasswordDialog";
import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { packageOptions } from "@/components/companies/package-choice";
import { TypedConfirmDialog } from "@/components/companies/typed-confirm-dialog";
import { useAreaAction } from "@/components/companies/use-area-action";
import { Button, ButtonLink } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DateField, Select } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { nextDay, ymdInZone } from "@/lib/companies/dates";
import type { PackageSummary } from "@/lib/companies/model";
import { renewSchema } from "@/lib/companies/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { deleteCompany, renewCompanyPackage, setCompanyActive } from "@/server/actions/companies";

export type ActionCompany = {
  id: string;
  companyName: string;
  ownerName: string;
  active: boolean;
  /** The server accepts a new package now (the current one has ended). */
  renewable: boolean;
  /** "8 Dec 2026": the current end day, for the "not yet" sentence. */
  endsOn: string;
  zone: string;
  packageId: string;
};

type Dialog = "renew" | "password" | "status" | "delete" | null;

/**
 * The company page's actions. Each button shows only when the person's role allows it; dangerous
 * ones ask first (turning off, deleting with the name typed); success is only said after the server
 * said so.
 */
export function CompanyActions({
  company,
  packages,
  can,
  editHref,
  listHref,
}: {
  company: ActionCompany;
  /** Choices for Renew package; null when they could not be loaded. */
  packages: PackageSummary[] | null;
  can: { edit: boolean; remove: boolean; password: boolean };
  editHref: string;
  listHref: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const action = useAreaAction();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);

  if (!can.edit && !can.remove && !can.password) return null;

  return (
    <>
      <ButtonRow stack="auto">
        {can.edit ? (
          <ButtonLink href={editHref} variant="secondary" size="md" icon={Pencil}>
            {t("companies.actions.edit")}
          </ButtonLink>
        ) : null}
        {can.edit ? (
          <Button variant="secondary" size="md" icon={CalendarClock} onClick={() => setDialog("renew")}>
            {t("companies.actions.renew")}
          </Button>
        ) : null}
        {can.password ? (
          <Button variant="secondary" size="md" icon={KeyRound} onClick={() => setDialog("password")}>
            {t("companies.actions.password")}
          </Button>
        ) : null}
        {can.edit ? (
          <Button
            variant={company.active ? "secondary" : "primary"}
            size="md"
            icon={Power}
            onClick={() => setDialog("status")}
          >
            {company.active ? t("companies.actions.turnOff") : t("companies.actions.turnOn")}
          </Button>
        ) : null}
        {can.remove ? (
          <Button variant="danger" size="md" icon={Trash2} onClick={() => setDialog("delete")}>
            {t("companies.actions.delete")}
          </Button>
        ) : null}
      </ButtonRow>

      {can.edit ? (
        <FormDialog
          open={dialog === "renew"}
          title={t("companies.renew.title", { name: company.companyName })}
          onClose={close}
        >
          {company.renewable ? (
            <RenewForm company={company} packages={packages} onDone={close} />
          ) : (
            <div className="flex flex-col gap-5">
              <Notice kind="info">{t("companies.renew.notYet", { date: company.endsOn })}</Notice>
              <ButtonRow>
                <Button variant="secondary" size="lg" onClick={close}>
                  {t("common.close")}
                </Button>
              </ButtonRow>
            </div>
          )}
        </FormDialog>
      ) : null}

      {can.password ? (
        <ChangeUserPasswordDialog
          userId={company.id}
          userName={company.companyName}
          open={dialog === "password"}
          onClose={close}
        />
      ) : null}

      {can.edit ? (
        <ConfirmDialog
          open={dialog === "status"}
          title={
            company.active
              ? t("companies.turnOff.title", { name: company.companyName })
              : t("companies.turnOn.title", { name: company.companyName })
          }
          message={
            company.active
              ? t("companies.turnOff.message", { name: company.companyName })
              : t("companies.turnOn.message")
          }
          confirmLabel={company.active ? t("companies.turnOff.confirm") : t("companies.turnOn.confirm")}
          cancelLabel={company.active ? t("companies.turnOff.cancel") : t("companies.turnOn.cancel")}
          busy={action.pending}
          onCancel={close}
          onConfirm={() => action.run(() => setCompanyActive({ id: company.id, active: !company.active }), close)}
        />
      ) : null}

      {can.remove ? (
        <TypedConfirmDialog
          open={dialog === "delete"}
          title={t("companies.remove.title", { name: company.companyName })}
          message={t("companies.remove.message", { name: company.companyName })}
          name={company.companyName}
          typeLabel={t("companies.remove.typeLabel", { name: company.companyName })}
          mismatch={t("companies.remove.mismatch")}
          confirmLabel={t("companies.remove.confirm")}
          cancelLabel={t("companies.remove.cancel")}
          busy={action.pending}
          onCancel={close}
          onConfirm={() =>
            action.run(
              () => deleteCompany({ id: company.id }),
              () => {
                close();
                router.push(listHref);
              },
            )
          }
        />
      ) : null}
    </>
  );
}

function RenewForm({
  company,
  packages,
  onDone,
}: {
  company: ActionCompany;
  packages: PackageSummary[] | null;
  onDone: () => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const toast = useToast();
  const form = useServerForm(renewSchema(company.zone));
  const tomorrow = nextDay(ymdInZone(new Date(), company.zone));

  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => renewCompanyPackage({ id: company.id, ...values }),
        (result) => {
          toast.success(result.message ?? t("companies.form.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg">{t("companies.renew.intro")}</p>
      {packages === null ? <Notice kind="error">{t("companies.form.packagesFailed")}</Notice> : null}
      <Select
        name="packageId"
        label={t("companies.form.package")}
        placeholder={t("companies.form.packagePlaceholder")}
        options={packageOptions(packages ?? [], i18n)}
        defaultValue={packages?.some((entry) => entry.id === company.packageId) ? company.packageId : ""}
        error={form.fieldError("packageId")}
      />
      <DateField
        name="expiryDate"
        label={t("companies.form.expiry")}
        help={t("companies.form.expiryHelp")}
        min={tomorrow}
        error={form.fieldError("expiryDate")}
      />
      <Notice kind="info">{t("companies.renew.warning")}</Notice>
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" size="lg" onClick={onDone}>
          {t("companies.renew.cancel")}
        </Button>
        <Button type="submit" variant="primary" size="lg" busy={form.pending}>
          {t("companies.renew.save")}
        </Button>
      </ButtonRow>
    </form>
  );
}
