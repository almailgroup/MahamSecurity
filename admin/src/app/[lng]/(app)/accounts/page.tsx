import { redirect } from "next/navigation";

import { RetryError } from "@/components/companies/retry-error";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { PageHeader } from "@/components/ui/page-header";
import { accountsAccess } from "@/config/accounts-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { companyPath, deleteKind, filterValues, isFiltered, openTarget, readAccountFilters } from "@/lib/accounts/accounts";
import { errorText } from "@/lib/action-result";
import { listHref, pageCount, type SearchParams } from "@/lib/companies/list";
import { loadAccountPage, loadAccountTotal } from "@/server/accounts";
import { requireAccess } from "@/server/auth";
import { imageAddresses, loadAllCompanies } from "@/server/companies";

import type { AccountListRow, CompanyChoice } from "./account-cells";
import { AccountList } from "./account-list";
import { DownloadAccounts } from "./download-accounts";

export const generateMetadata = pageMetadata("accounts");

/**
 * All accounts: every account on the platform with its type, role and company. Read only; search,
 * type, status, company and paging in the address. The platform owner only.
 */
export default async function AccountsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(accountsAccess.list);
  if (!access.allowed) return <NoAccess />;
  const filters = readAccountFilters(await searchParams);
  const { t, locale, intlLocale } = await getI18n();
  const base = localizePath(locale, "/accounts");
  const filtered = isFiltered(filters);

  const [data, platformTotal, companies] = await Promise.all([
    loadAccountPage(filters, access.viewer),
    filtered ? loadAccountTotal(access.viewer) : Promise.resolve(null),
    loadAllCompanies(),
  ]);
  // A page past the end (an old link) shows the last page instead.
  if (data.ok && data.rows.length === 0 && filters.page > 1 && data.meta.total > 0) {
    redirect(listHref(base, { ...filterValues(filters), page: pageCount(data.meta.total, filters.limit) }));
  }

  const selfId = access.session.user.id;
  const rows: AccountListRow[] = data.ok
    ? data.rows.map((row): AccountListRow => {
        const target = openTarget(row, selfId);
        const company = companyPath(row);
        return {
          ...row,
          ...imageAddresses(row.photo),
          self: row.id === selfId,
          remove: deleteKind(row, selfId),
          open: target.kind === "page" ? { kind: "page", href: localizePath(locale, target.path) } : target,
          companyHref: company ? localizePath(locale, company) : null,
        };
      })
    : [];
  const companyChoices: CompanyChoice[] | null = companies.ok
    ? companies.value
        .map((company) => ({ value: company.id, label: company.companyName || company.ownerName }))
        .sort((a, b) => a.label.localeCompare(b.label, intlLocale))
    : null;
  const total = filtered ? platformTotal : data.ok ? data.meta.total : null;

  return (
    <>
      <PageHeader
        title={t("pages.accounts.title")}
        description={t("pages.accounts.description")}
        note={total !== null ? t("accounts.total", { count: total }) : undefined}
        action={
          data.ok ? (
            <DownloadAccounts
              filters={{ search: filters.search, type: filters.type, status: filters.status, company: filters.company }}
            />
          ) : null
        }
      />
      {data.ok ? (
        <AccountList rows={rows} meta={data.meta} filters={filters} base={base} companies={companyChoices} />
      ) : (
        <RetryError>{data.error.kind === "network" ? t("accounts.list.loadFailed") : errorText(data.error, t)}</RetryError>
      )}
    </>
  );
}
