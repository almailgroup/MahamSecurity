"use client";

import Link from "next/link";

import { LocalDateTime } from "@/components/team/local-date-time";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import type { AccountRow, DeleteKind } from "@/lib/accounts/accounts";

/** A row as the server page hands it over: plain data, addresses already in the page language. */
export type AccountListRow = Omit<AccountRow, "photo"> & {
  /** Full addresses of the photo and its thumbnail, or null. */
  photo: string | null;
  thumb: string | null;
  /** The signed-in person's own account. */
  self: boolean;
  open: { kind: "page"; href: string } | { kind: "details" } | { kind: "none" };
  /** How Delete works for this row, or null when it has no Delete (the platform admin). */
  remove: DeleteKind | null;
  companyHref: string | null;
};

export type CompanyChoice = { value: string; label: string };

export const linkClass = "underline decoration-2 underline-offset-4 hover:no-underline";

export function AccountStatus({ active }: { active: boolean }) {
  const { t } = useI18n();
  return (
    <StatusBadge tone={active ? "success" : "neutral"}>
      {active ? t("accounts.status.active") : t("accounts.status.inactive")}
    </StatusBadge>
  );
}

/** The company's name, linked to its page; a dash (read as "Not in a company") for the admin and sub admins. */
export function CompanyCell({ row }: { row: Pick<AccountListRow, "company" | "companyHref"> }) {
  const { t } = useI18n();
  if (!row.company) {
    return (
      <span className="text-fg-muted">
        <span aria-hidden="true">—</span>
        <span className="sr-only">{t("accounts.list.noCompany")}</span>
      </span>
    );
  }
  const name = row.company.name || t("accounts.list.unnamedCompany");
  return row.companyHref ? (
    <Link href={row.companyHref} className={linkClass}>
      <bdi>{name}</bdi>
    </Link>
  ) : (
    <bdi>{name}</bdi>
  );
}

export function LastSignIn({ value }: { value: string | null }) {
  const { t } = useI18n();
  return value ? <LocalDateTime value={value} dateOnly /> : <span className="text-fg-muted">{t("accounts.list.neverSignedIn")}</span>;
}
