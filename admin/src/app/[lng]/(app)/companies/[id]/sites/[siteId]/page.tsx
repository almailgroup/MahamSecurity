import { MapPin } from "lucide-react";

import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { RetryError } from "@/components/companies/retry-error";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { companyAccess } from "@/config/company-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { formatDay } from "@/lib/companies/format";
import { firstParam, isObjectId, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { requireAccess } from "@/server/auth";
import { loadCompany, loadSite } from "@/server/companies";

export const generateMetadata = pageMetadata("companies");

/** One site of a company, read only (the old "View site" screen). The site's QR secret is never shown. */
export default async function SitePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; siteId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(companyAccess.site);
  if (!access.allowed) return <NoAccess />;
  const { id, siteId } = await params;
  const { t, locale, intlLocale } = await getI18n();
  const companyBase = localizePath(locale, `/companies/${id}`);
  const back = safeReturnPath(firstParam((await searchParams).from), `${companyBase}?tab=sites`);
  const [company, loaded] = await Promise.all([
    isObjectId(id) ? loadCompany(id) : Promise.resolve({ ok: true as const, value: null }),
    isObjectId(siteId) ? loadSite(siteId) : Promise.resolve({ ok: true as const, value: null }),
  ]);
  const companyName = company.ok && company.value ? company.value.companyName : "";
  const backLink = (
    <AreaLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {companyName ? t("companies.site.back", { name: companyName }) : t("companies.allCompanies")}
    </AreaLink>
  );
  if (!loaded.ok) {
    return (
      <div className="flex flex-col">
        {backLink}
        <RetryError>{errorText(loaded.error, t)}</RetryError>
      </div>
    );
  }
  const site = loaded.value;
  if (!site) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={MapPin}>{t("companies.site.notFound")}</EmptyState>
      </div>
    );
  }
  const number = (value: number | null) => (value === null ? "" : value.toLocaleString(intlLocale));
  const mapLink = site.point
    ? `https://www.openstreetmap.org/?mlat=${site.point[0]}&mlon=${site.point[1]}#map=17/${site.point[0]}/${site.point[1]}`
    : null;

  return (
    <div className="flex flex-col">
      {backLink}
      <header className="mb-6 flex flex-col gap-2">
        <h1 className="text-title font-bold break-words text-fg">{site.name}</h1>
        {companyName ? <p className="text-body text-fg-muted">{companyName}</p> : null}
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone={site.active ? "success" : "neutral"}>
            {site.active ? t("companies.status.active") : t("companies.status.off")}
          </StatusBadge>
        </div>
      </header>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Section title={t("companies.site.details")}>
          <DetailList
            empty={t("companies.notSet")}
            items={[
              { label: t("companies.site.name"), value: site.name },
              { label: t("companies.site.email"), value: site.email, ltr: true },
              { label: t("companies.site.mobile"), value: site.mobile, ltr: true },
              { label: t("companies.site.added"), value: formatDay(site.createdAt, intlLocale) },
              {
                label: t("companies.site.selfies"),
                value:
                  site.selfieReminders === null ? t("companies.site.companyDefault") : number(site.selfieReminders),
              },
              {
                label: t("companies.site.selfieTimeout"),
                value: site.selfieTimeout === null ? t("companies.site.companyDefault") : number(site.selfieTimeout),
              },
            ]}
          />
        </Section>
        <Section title={t("companies.site.location")}>
          <DetailList
            empty={t("companies.notSet")}
            items={[
              { label: t("companies.site.address"), value: site.address },
              { label: t("companies.site.country"), value: site.country },
              { label: t("companies.site.state"), value: site.state },
              { label: t("companies.site.city"), value: site.city },
              {
                label: t("companies.site.radius"),
                value: site.radius === null ? "" : t("companies.site.radiusValue", { value: number(site.radius) }),
              },
            ]}
          />
          {mapLink ? (
            <AreaLink href={mapLink} icon="external" variant="secondary" size="md" className="self-start" newTab>
              {t("companies.site.map")}
            </AreaLink>
          ) : null}
        </Section>
      </div>
    </div>
  );
}
