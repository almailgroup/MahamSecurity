import { redirect } from "next/navigation";

import { AreaLink } from "@/components/companies/area-link";
import { RetryError } from "@/components/companies/retry-error";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess } from "@/config/access";
import { companyAccess, packageAccess } from "@/config/company-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { listHref, pageCount, readListState, type SearchParams } from "@/lib/companies/list";
import { companiesPerPackage } from "@/lib/companies/model";
import { requireAccess } from "@/server/auth";
import { loadAllCompanies, loadPackagePage } from "@/server/companies";

import { PackageList, type PackageCard } from "./package-list";

export const generateMetadata = pageMetadata("packages");

/**
 * Packages as cards: price and limits in words, how many companies use each (when the person may
 * see companies), search and paging in the address.
 */
export default async function PackagesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(packageAccess.list);
  if (!access.allowed) return <NoAccess />;
  const { search, page, limit } = readListState(await searchParams);
  const filters = { search, page, limit };
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/packages");
  const viewer = access.viewer;

  const [data, companies] = await Promise.all([
    loadPackagePage(filters),
    canAccess(viewer, companyAccess.list) ? loadAllCompanies() : Promise.resolve(null),
  ]);
  if (data.ok && data.rows.length === 0 && page > 1 && data.meta.total > 0) {
    redirect(listHref(base, { ...filters, page: pageCount(data.meta.total, limit) }));
  }
  const counts = companies?.ok ? companiesPerPackage(companies.value) : null;
  const here = listHref(base, filters);
  const canAdd = canAccess(viewer, packageAccess.add);

  const cards: PackageCard[] = data.ok
    ? data.rows.map((entry) => ({ ...entry, companies: counts ? (counts.get(entry.id) ?? 0) : null }))
    : [];

  return (
    <>
      <PageHeader
        title={t("pages.packages.title")}
        description={t("pages.packages.description")}
        action={
          canAdd ? (
            <AreaLink href={`${base}/new?from=${encodeURIComponent(here)}`} icon="add">
              {t("packages.add")}
            </AreaLink>
          ) : null
        }
      />
      {data.ok ? (
        <PackageList
          cards={cards}
          meta={data.meta}
          filters={filters}
          base={base}
          here={here}
          canAdd={canAdd}
          canEdit={canAccess(viewer, packageAccess.edit)}
          canDelete={canAccess(viewer, packageAccess.remove)}
        />
      ) : (
        <RetryError>{errorText(data.error, t)}</RetryError>
      )}
    </>
  );
}
