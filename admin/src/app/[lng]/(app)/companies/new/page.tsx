import { AreaLink } from "@/components/companies/area-link";
import { NoAccess } from "@/components/shell/no-access";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess } from "@/config/access";
import { companyAccess, packageAccess } from "@/config/company-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { firstParam, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { timezoneOptions } from "@/lib/companies/timezones";
import { requireAccess } from "@/server/auth";
import { loadPackageChoices } from "@/server/companies";

import { CompanyForm } from "../company-form";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("companies.form.addTitle") };
}

/** Add a company. Back, Cancel and Save return to the list as it was (filters kept). */
export default async function NewCompanyPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(companyAccess.add);
  if (!access.allowed) return <NoAccess />;
  const { t, locale, intlLocale } = await getI18n();
  const base = localizePath(locale, "/companies");
  const backHref = safeReturnPath(firstParam((await searchParams).from), base);
  const packages = await loadPackageChoices(access.viewer);
  const addPackageHref = canAccess(access.viewer, packageAccess.add) ? localizePath(locale, "/packages/new") : null;

  return (
    <>
      <AreaLink href={backHref} icon="back" variant="ghost" size="md" className="mb-4 self-start">
        {t("companies.allCompanies")}
      </AreaLink>
      <PageHeader title={t("companies.form.addTitle")} description={t("companies.form.addIntro")} />
      <CompanyForm
        packages={packages.ok ? packages.value : null}
        backHref={backHref}
        addPackageHref={addPackageHref}
        zoneOptions={timezoneOptions(intlLocale)}
      />
    </>
  );
}
