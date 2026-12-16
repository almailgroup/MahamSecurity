import { redirect } from "next/navigation";

import { AreaLink } from "@/components/companies/area-link";
import { RetryError } from "@/components/companies/retry-error";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess } from "@/config/access";
import { companyAccess } from "@/config/company-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { packageState, safeZone } from "@/lib/companies/dates";
import { listHref, pageCount, readListState, type SearchParams } from "@/lib/companies/list";
import { requireAccess } from "@/server/auth";
import { imageAddresses, loadCompanyPage } from "@/server/companies";

import { CompanyList, type CompanyListRow } from "./company-list";

export const generateMetadata = pageMetadata("companies");

/** Companies: search (owner name, email, mobile), status and paging in the address, newest first. */
export default async function CompaniesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(companyAccess.list);
  if (!access.allowed) return <NoAccess />;
  const filters = readListState(await searchParams);
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/companies");

  const data = await loadCompanyPage(filters);
  // A page past the end (after a delete, or an old link) shows the last page instead.
  if (data.ok && data.rows.length === 0 && filters.page > 1 && data.meta.total > 0) {
    redirect(listHref(base, { ...filters, page: pageCount(data.meta.total, filters.limit) }));
  }
  const here = listHref(base, filters);
  const canAdd = canAccess(access.viewer, companyAccess.add);
  const now = new Date();

  const rows: CompanyListRow[] = data.ok
    ? data.rows.map((company) => ({
        id: company.id,
        companyName: company.companyName,
        ownerName: company.ownerName,
        email: company.email,
        active: company.active,
        packageTitle: company.package?.title ?? "",
        state: packageState(company.expiryDate, safeZone(company.timezone), now),
        ...imageAddresses(company.photo),
      }))
    : [];

  return (
    <>
      <PageHeader
        title={t("pages.companies.title")}
        description={t("pages.companies.description")}
        action={
          canAdd ? (
            <AreaLink href={`${base}/new?from=${encodeURIComponent(here)}`} icon="add">
              {t("companies.add")}
            </AreaLink>
          ) : null
        }
      />
      {data.ok ? (
        <CompanyList
          rows={rows}
          meta={data.meta}
          filters={filters}
          base={base}
          here={here}
          canAdd={canAdd}
          canEdit={canAccess(access.viewer, companyAccess.edit)}
        />
      ) : (
        <RetryError>{errorText(data.error, t)}</RetryError>
      )}
    </>
  );
}
