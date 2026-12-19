"use client";

import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { EmailText } from "@/components/team/email-text";
import { LocalDateTime } from "@/components/team/local-date-time";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { Notice } from "@/components/ui/notice";
import { useI18n } from "@/i18n/client";
import { shownName, typeWord } from "@/lib/accounts/accounts";

import { AccountStatus, CompanyCell, LastSignIn, type AccountListRow } from "./account-cells";

/**
 * The details of an account that has no page in this portal (company staff, site management, site
 * supervisors): read only, with a link to its company. Changes are made by the company.
 */
export function AccountDetailsDialog({ row, onClose }: { row: AccountListRow | null; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <FormDialog open={row !== null} title={row ? shownName(row) : ""} onClose={onClose}>
      {row ? (
        <div className="flex flex-col gap-5">
          <Notice>{t("accounts.details.managed")}</Notice>
          <DetailList
            empty={t("accounts.details.notSet")}
            items={[
              { label: t("accounts.columns.type"), value: t(`accounts.types.${typeWord(row.userType)}`) },
              { label: t("accounts.columns.role"), value: row.role || t("accounts.list.noRole") },
              { label: t("accounts.columns.company"), value: <CompanyCell row={row} /> },
              { label: t("accounts.columns.email"), value: row.email ? <EmailText email={row.email} /> : "" },
              { label: t("accounts.columns.mobile"), value: row.mobile, ltr: true },
              { label: t("accounts.columns.status"), value: <AccountStatus active={row.active} /> },
              { label: t("accounts.columns.lastLogin"), value: <LastSignIn value={row.lastLogin} /> },
              {
                label: t("accounts.columns.created"),
                value: row.createdAt ? <LocalDateTime value={row.createdAt} dateOnly /> : "",
              },
            ]}
          />
          <ButtonRow stack="always">
            <Button variant="secondary" size="lg" onClick={onClose}>
              {t("accounts.details.close")}
            </Button>
          </ButtonRow>
        </div>
      ) : null}
    </FormDialog>
  );
}
