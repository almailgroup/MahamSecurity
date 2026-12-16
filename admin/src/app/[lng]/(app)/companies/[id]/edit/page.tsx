import { Building2 } from "lucide-react";

import { AreaLink } from "@/components/companies/area-link";
import { RetryError } from "@/components/companies/retry-error";
import { NoAccess } from "@/components/shell/no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess } from "@/config/access";
import { companyAccess, packageAccess } from "@/config/company-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { canRenew, packageState, safeZone } from "@/lib/companies/dates";
import { formatDay } from "@/lib/companies/format";
import { firstParam, isObjectId, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { zoneLabel } from "@/lib/companies/timezones";
import { requireAccess } from "@/server/auth";
import { imageAddresses, loadCompany, loadPackageChoices } from "@/server/companies";

import { CompanyForm } from "../../company-form";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getI18n();
  const { id } = await params;
  const loaded = isObjectId(id) ? await loadCompany(id) : null;
  const name = loaded?.ok && loaded.value ? loaded.value.companyName : "";
  return { title: name ? t("companies.form.editTitle", { name }) : t("pages.companies.title") };
}

/**
 * Edit a company. The package and its end day can only be changed once it has ended (the server
 * ignores them before that), and the attendance time zone is fixed, like in the old portal.
 */
export default async function EditCompanyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(companyAccess.edit);
  if (!access.allowed) return <NoAccess />;
  const { id } = await params;
  const { t, locale, intlLocale } = await getI18n();
  const companyBase = localizePath(locale, `/companies/${id}`);
  const backHref = safeReturnPath(firstParam((await searchParams).from), companyBase);
  const backLink = (
    <AreaLink href={backHref} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {t("companies.allCompanies")}
    </AreaLink>
  );

  const loaded = isObjectId(id) ? await loadCompany(id) : { ok: true as const, value: null };
  if (!loaded.ok) {
    return (
      <div className="flex flex-col">
        {backLink}
        <RetryError>{errorText(loaded.error, t)}</RetryError>
      </div>
    );
  }
  const company = loaded.value;
  if (!company) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={Building2}>{t("companies.page.notFound")}</EmptyState>
      </div>
    );
  }

  const zone = safeZone(company.timezone);
  const state = packageState(company.expiryDate, zone);
  const packageEditable = !company.package || canRenew(company.expiryDate);
  const packages = packageEditable ? await loadPackageChoices(access.viewer) : null;
  const addPackageHref = canAccess(access.viewer, packageAccess.add) ? localizePath(locale, "/packages/new") : null;

  return (
    <div className="flex flex-col">
      <AreaLink href={backHref} icon="back" variant="ghost" size="md" className="mb-4 self-start">
        {company.companyName}
      </AreaLink>
      <PageHeader
        title={t("companies.form.editTitle", { name: company.companyName })}
        description={t("companies.form.editIntro")}
      />
      <CompanyForm
        company={{
          id: company.id,
          cmpName: company.companyName,
          ownerName: company.ownerName,
          email: company.email,
          mobile: company.mobile,
          photo: imageAddresses(company.photo).photo,
          zone,
          packageId: company.package?.id ?? "",
          packageTitle: company.package?.title ?? "",
          endsOn: state.kind === "none" ? "" : formatDay(state.day, intlLocale),
          packageEditable,
        }}
        packages={packageEditable ? (packages?.ok ? packages.value : null) : []}
        zoneOptions={[{ value: zone, label: zoneLabel(zone, intlLocale) }]}
        backHref={backHref}
        addPackageHref={addPackageHref}
      />
    </div>
  );
}
