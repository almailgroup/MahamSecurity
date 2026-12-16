import { Building2 } from "lucide-react";

import { AreaLink } from "@/components/companies/area-link";
import { CompanyStatus, ExpiryBadge } from "@/components/companies/company-badges";
import { DetailList } from "@/components/companies/detail-list";
import { RetryError } from "@/components/companies/retry-error";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { canAccess } from "@/config/access";
import { companyAccess } from "@/config/company-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { canRenew, packageState, safeZone } from "@/lib/companies/dates";
import { formatDay, formatKwd } from "@/lib/companies/format";
import {
  firstParam,
  isObjectId,
  listHref,
  pageCount,
  readLimit,
  readListState,
  readPage,
  safeReturnPath,
  type SearchParams,
} from "@/lib/companies/list";
import { zoneLabel } from "@/lib/companies/timezones";
import { requireAccess } from "@/server/auth";
import {
  imageAddresses,
  loadCompany,
  loadEmployeeFilterChoices,
  loadEmployees,
  loadPackageChoices,
  loadSites,
} from "@/server/companies";

import { CompanyActions } from "./company-actions";
import { EmployeeList } from "./employee-list";
import { SiteList } from "./site-list";

export const generateMetadata = pageMetadata("companies");

type Tab = "details" | "employees" | "sites";

/**
 * One page per company: its package and end day, details, photo, and read-only lists of its
 * employees and sites (tabs with their own filters and paging). Actions follow the person's role.
 */
export default async function CompanyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(companyAccess.list);
  if (!access.allowed) return <NoAccess />;
  const { id } = await params;
  const query = await searchParams;
  const { t, locale, intlLocale } = await getI18n();
  const listBase = localizePath(locale, "/companies");
  const back = safeReturnPath(firstParam(query.from), listBase);
  const backLink = (
    <AreaLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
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

  const viewer = access.viewer;
  const can = {
    edit: canAccess(viewer, companyAccess.edit),
    remove: canAccess(viewer, companyAccess.remove),
    password: canAccess(viewer, companyAccess.password),
    employees: canAccess(viewer, companyAccess.employees),
    employee: canAccess(viewer, companyAccess.employee),
    sites: canAccess(viewer, companyAccess.sites),
    site: canAccess(viewer, companyAccess.site),
  };
  const requested = firstParam(query.tab);
  const tab: Tab =
    requested === "employees" && can.employees ? "employees" : requested === "sites" && can.sites ? "sites" : "details";

  const base = `${listBase}/${company.id}`;
  const from = back !== listBase ? back : "";
  const here = listHref(base, { tab: tab === "details" ? "" : tab, from });
  const zone = safeZone(company.timezone);
  const state = packageState(company.expiryDate, zone);
  const renewable = !company.package || canRenew(company.expiryDate);
  const packages = can.edit && renewable ? await loadPackageChoices(viewer) : null;
  const endsOn = state.kind === "none" ? "" : formatDay(state.day, intlLocale);
  const images = imageAddresses(company.photo);

  const tabs: { id: Tab; label: string }[] = [
    { id: "details", label: t("companies.page.details") },
    ...(can.employees ? [{ id: "employees" as const, label: t("companies.page.employees") }] : []),
    ...(can.sites ? [{ id: "sites" as const, label: t("companies.page.sites") }] : []),
  ];

  return (
    <div className="flex flex-col">
      {backLink}
      <header className="mb-6 flex flex-col gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-title font-bold break-words text-fg">{company.companyName}</h1>
          <p className="text-body text-fg-muted">{t("companies.owner", { name: company.ownerName })}</p>
          <div className="flex flex-wrap gap-2">
            <CompanyStatus active={company.active} />
            <ExpiryBadge state={state} />
          </div>
        </div>
        <CompanyActions
          company={{
            id: company.id,
            companyName: company.companyName,
            ownerName: company.ownerName,
            active: company.active,
            renewable,
            endsOn,
            zone,
            packageId: company.package?.id ?? "",
          }}
          packages={packages ? (packages.ok ? packages.value : null) : []}
          can={can}
          editHref={`${base}/edit?from=${encodeURIComponent(here)}`}
          listHref={back}
        />
      </header>

      {tabs.length > 1 ? (
        <nav aria-label={t("companies.page.tabs")} className="mb-6 flex flex-wrap gap-3">
          {tabs.map((entry) => (
            <AreaLink
              key={entry.id}
              href={listHref(base, { tab: entry.id === "details" ? "" : entry.id, from })}
              variant={entry.id === tab ? "primary" : "secondary"}
              size="md"
              current={entry.id === tab}
            >
              {entry.label}
            </AreaLink>
          ))}
        </nav>
      ) : null}

      {tab === "details" ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Section title={t("companies.page.packageTitle")} className="xl:col-span-2">
            {state.kind === "ended" ? <Notice kind="error">{t("companies.page.expiredWarning")}</Notice> : null}
            {state.kind === "soon" || state.kind === "today" ? (
              <Notice kind="info">{t("companies.page.soonWarning")}</Notice>
            ) : null}
            <DetailList
              empty={t("companies.notSet")}
              items={[
                { label: t("companies.page.packageName"), value: company.package?.title ?? "" },
                {
                  label: t("companies.page.price"),
                  value: company.package ? formatKwd(company.package.amount, intlLocale) : "",
                  ltr: true,
                },
                {
                  label: t("companies.page.employeesAllowed"),
                  value: company.guardLimit ? company.guardLimit.toLocaleString(intlLocale) : "",
                },
                {
                  label: t("companies.page.sitesAllowed"),
                  value: company.siteLimit ? company.siteLimit.toLocaleString(intlLocale) : "",
                },
                {
                  label: t("companies.page.endsOn"),
                  value: endsOn ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span>{endsOn}</span>
                      <ExpiryBadge state={state} />
                    </span>
                  ) : (
                    ""
                  ),
                },
              ]}
            />
            <p className="text-caption text-fg-muted">{t("companies.page.limitsNote")}</p>
          </Section>
          <Section title={t("companies.page.companyTitle")}>
            <DetailList
              empty={t("companies.notSet")}
              items={[
                { label: t("companies.page.companyName"), value: company.companyName },
                { label: t("companies.page.status"), value: <CompanyStatus active={company.active} /> },
                {
                  label: t("companies.page.timezone"),
                  value: company.timezone ? zoneLabel(company.timezone, intlLocale) : "",
                  ltr: true,
                },
              ]}
            />
          </Section>
          <Section title={t("companies.page.contactTitle")}>
            <DetailList
              empty={t("companies.notSet")}
              items={[
                { label: t("companies.page.ownerName"), value: company.ownerName },
                { label: t("companies.page.email"), value: company.email, ltr: true },
                { label: t("companies.page.mobile"), value: company.mobile, ltr: true },
              ]}
            />
          </Section>
          <Section title={t("companies.page.photoTitle")} className="xl:col-span-2">
            {images.photo ? (
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- images live on the backend's storage */}
                <img
                  src={images.thumb ?? images.photo}
                  alt={t("companies.page.photoAlt", { name: company.companyName })}
                  className="size-32 rounded-card border border-outline object-cover"
                />
                <AreaLink href={images.photo} icon="external" variant="secondary" size="md" newTab>
                  {t("companies.page.openPhoto")}
                </AreaLink>
              </div>
            ) : (
              <p className="text-body text-fg-muted">{t("companies.page.noPhoto")}</p>
            )}
          </Section>
        </div>
      ) : null}

      {tab === "employees" ? (
        <EmployeesTab
          companyId={company.id}
          companyName={company.companyName}
          base={base}
          here={here}
          query={query}
          viewer={viewer}
          canOpen={can.employee}
        />
      ) : null}

      {tab === "sites" ? (
        <SitesTab
          companyId={company.id}
          companyName={company.companyName}
          base={base}
          here={here}
          query={query}
          canOpen={can.site}
        />
      ) : null}
    </div>
  );
}

async function EmployeesTab({
  companyId,
  companyName,
  base,
  here,
  query,
  viewer,
  canOpen,
}: {
  companyId: string;
  companyName: string;
  base: string;
  here: string;
  query: SearchParams;
  viewer: Parameters<typeof loadEmployeeFilterChoices>[1];
  canOpen: boolean;
}) {
  const { t } = await getI18n();
  const state = readListState(query);
  const type = firstParam(query.type);
  const site = firstParam(query.site);
  const filters = {
    ...state,
    type: isObjectId(type) ? type : "",
    site: isObjectId(site) ? site : "",
    expired: firstParam(query.expired) === "1",
  };
  const [data, choices] = await Promise.all([
    loadEmployees(companyId, filters),
    loadEmployeeFilterChoices(companyId, viewer),
  ]);
  if (!data.ok) return <RetryError>{errorText(data.error, t)}</RetryError>;
  return (
    <EmployeeList
      rows={data.rows}
      meta={data.meta}
      filters={filters}
      from={firstParam(query.from)}
      companyName={companyName}
      types={choices.types}
      sites={choices.sites}
      openBase={canOpen ? `${base}/employees` : null}
      here={here}
      totalPages={pageCount(data.meta.total, filters.limit)}
    />
  );
}

async function SitesTab({
  companyId,
  companyName,
  base,
  here,
  query,
  canOpen,
}: {
  companyId: string;
  companyName: string;
  base: string;
  here: string;
  query: SearchParams;
  canOpen: boolean;
}) {
  const { t } = await getI18n();
  const filters = {
    ...readListState(query),
    page: readPage(firstParam(query.page)),
    limit: readLimit(firstParam(query.limit)),
  };
  const data = await loadSites(companyId, filters);
  if (!data.ok) return <RetryError>{errorText(data.error, t)}</RetryError>;
  return (
    <SiteList
      rows={data.rows}
      meta={data.meta}
      filters={filters}
      from={firstParam(query.from)}
      companyName={companyName}
      openBase={canOpen ? `${base}/sites` : null}
      here={here}
      totalPages={pageCount(data.meta.total, filters.limit)}
    />
  );
}
