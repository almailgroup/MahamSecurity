"use client";

import { Building2 } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

import { Avatar } from "@/components/account/avatar";
import { CompanyStatus } from "@/components/companies/company-badges";
import { DataList } from "@/components/ui/data-list";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";

export type NewestCompany = {
  id: string;
  companyName: string;
  ownerName: string;
  email: string;
  active: boolean;
  photo: string | null;
  thumb: string | null;
};

/** The newest companies, with paging (`cpage` in the address) and a link to each company. */
export function NewestCompanies({
  rows,
  page,
  totalPages,
  companiesBase,
}: {
  rows: NewestCompany[];
  page: number;
  totalPages: number;
  companiesBase: string;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const params = useSearchParams();
  const hrefForPage = (target: number) => {
    const next = new URLSearchParams(params.toString());
    if (target <= 1) next.delete("cpage");
    else next.set("cpage", String(target));
    const query = next.toString();
    return `${query ? `${pathname}?${query}` : pathname}#newest-companies`;
  };
  return (
    <div className="flex flex-col gap-4">
      <DataList
        rows={rows}
        rowKey={(row) => row.id}
        caption={t("dashboard.newest.caption")}
        actions={[
          {
            label: t("common.open"),
            icon: Building2,
            accessibleLabel: (row) => t("companies.openLabel", { name: row.companyName }),
            href: (row) => `${companiesBase}/${row.id}`,
          },
        ]}
        columns={[
          {
            key: "company",
            header: t("companies.columns.company"),
            primary: true,
            cell: (row) => (
              <span className="flex items-center gap-3">
                <Avatar name={row.companyName} photo={row.photo} thumb={row.thumb} />
                <span className="flex min-w-0 flex-col">
                  <span className="break-words">{row.companyName}</span>
                  <span className="text-caption font-normal text-fg-muted">
                    {t("companies.owner", { name: row.ownerName })}
                  </span>
                </span>
              </span>
            ),
          },
          {
            key: "email",
            header: t("companies.columns.email"),
            cell: (row) => (
              <span dir="ltr" className="break-all">
                {row.email}
              </span>
            ),
          },
          {
            key: "status",
            header: t("companies.columns.status"),
            nowrap: true,
            cell: (row) => <CompanyStatus active={row.active} />,
          },
        ]}
      />
      <Pagination page={page} totalPages={totalPages} hrefForPage={hrefForPage} />
    </div>
  );
}
