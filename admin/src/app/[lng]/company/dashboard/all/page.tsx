import type { ReactNode } from "react";

import { AreaLink } from "@/components/companies/area-link";
import { RetryError } from "@/components/companies/retry-error";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { panelMetadata } from "@/components/panel/panel-metadata";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { canPanelAccess, companyAccess } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { firstParam, listHref, pageCount, readLimit, readPage, type SearchParams } from "@/lib/companies/list";
import { toAvailabilityRows, toEmployeeRows, toMissingRows, toSiteRows, totalOf } from "@/lib/panel/dashboard";
import { pageApi } from "@/server/api/client";
import { requirePanelPage } from "@/server/panel";

import { AvailabilityList, MissingList, OverviewList } from "./overview-list";

export const generateMetadata = panelMetadata("companySeeAll");

const VIEWS = ["sites", "employees", "availability"] as const;
type View = (typeof VIEWS)[number];
const SHORT_LIST = 10;

/**
 * Behind the dashboard's "See all": the sites and employees tables and the availability lists, one
 * at a time (`?view=`), each shown only with its list permission.
 */
export default async function CompanySeeAllPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requirePanelPage("companySeeAll");
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { viewer } = access;
  const { t, locale } = await getI18n();
  const query = await searchParams;
  const allowed: Record<View, boolean> = {
    sites: canPanelAccess(viewer, companyAccess.sitesTable),
    employees: canPanelAccess(viewer, companyAccess.employeesTable),
    availability: canPanelAccess(viewer, companyAccess.availability),
  };
  const views = VIEWS.filter((view) => allowed[view]);
  const asked = firstParam(query.view) as View;
  const view: View | null = views.includes(asked) ? asked : (views[0] ?? null);
  const page = readPage(firstParam(query.page));
  const limit = readLimit(firstParam(query.limit));
  const base = localizePath(locale, "/company/dashboard/all");
  const labels: Record<View, string> = {
    sites: t("panel.seeAll.sites"),
    employees: t("panel.seeAll.employees"),
    availability: t("panel.seeAll.availability"),
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("panel.pages.seeAll")}
        description={t("panel.seeAll.intro")}
        action={
          <AreaLink href={localizePath(locale, "/company/dashboard")} icon="back" variant="secondary" size="md">
            {t("panel.seeAll.back")}
          </AreaLink>
        }
      />
      {views.length > 1 ? (
        <nav aria-label={t("panel.pages.seeAll")} className="flex flex-wrap gap-2">
          {views.map((entry) => (
            <AreaLink
              key={entry}
              href={listHref(base, { view: entry })}
              variant={entry === view ? "primary" : "secondary"}
              size="md"
              current={entry === view}
            >
              {labels[entry]}
            </AreaLink>
          ))}
        </nav>
      ) : null}
      {view === "sites" || view === "employees" ? <TableView view={view} page={page} limit={limit} title={labels[view]} /> : null}
      {view === "availability" ? <AvailabilityView /> : null}
      {view === null ? <p className="text-body text-fg">{t("panel.dashboard.noTiles")}</p> : null}
    </div>
  );
}

async function TableView({ view, page, limit, title }: { view: "sites" | "employees"; page: number; limit: number; title: string }) {
  const { t } = await getI18n();
  // The old dashboard's site table sends isPermission=true; its employee table does not.
  const result =
    view === "sites"
      ? await pageApi<unknown>("/site/site-list", { query: { page, limit, isPermission: true } })
      : await pageApi<unknown>("/gaurd/guard-list", { query: { page, limit } });
  return (
    <Section id={view} title={title}>
      {result.ok ? (
        <OverviewList
          view={view}
          rows={view === "sites" ? toSiteRows(result.data) : toEmployeeRows(result.data)}
          page={page}
          limit={limit}
          totalPages={pageCount(totalOf(result.meta, Array.isArray(result.data) ? result.data.length : 0), limit)}
        />
      ) : (
        <RetryError>{errorText(result.error, t)}</RetryError>
      )}
    </Section>
  );
}

async function AvailabilityView() {
  const { t } = await getI18n();
  const short = { page: 1, limit: SHORT_LIST };
  const [ending, free, noSupervisor, noGuard] = await Promise.all([
    pageApi<unknown>("/scheduling/employee-availability", { query: { ...short, daysLeft: 7, assigneeUserType: 5 } }),
    pageApi<unknown>("/scheduling/employee-availability", { query: { ...short, daysLeft: "free", assigneeUserType: 5 } }),
    pageApi<unknown>("/dashboard/unassigned-site-managements", { query: short }),
    pageApi<unknown>("/dashboard/sites-without-assigned-guard", { query: short }),
  ]);
  const part = (id: string, title: string, body: ReactNode) => (
    <div className="flex flex-col gap-3 border-t border-outline pt-5 first:border-t-0 first:pt-0">
      <h3 id={id} className="text-body font-semibold text-fg">
        {title}
      </h3>
      {body}
    </div>
  );
  const rowsOf = (data: unknown) => (Array.isArray(data) ? data.length : 0);
  return (
    <Section id="availability" title={t("panel.seeAll.availability")} description={t("panel.seeAll.availabilityHelp")}>
      {part(
        "ending",
        t("panel.seeAll.ending"),
        ending.ok ? (
          <AvailabilityList kind="ending" rows={toAvailabilityRows(ending.data)} total={totalOf(ending.meta, rowsOf(ending.data))} caption={t("panel.seeAll.ending")} />
        ) : (
          <RetryError>{errorText(ending.error, t)}</RetryError>
        ),
      )}
      {part(
        "free",
        t("panel.seeAll.free"),
        free.ok ? (
          <AvailabilityList kind="free" rows={toAvailabilityRows(free.data)} total={totalOf(free.meta, rowsOf(free.data))} caption={t("panel.seeAll.free")} />
        ) : (
          <RetryError>{errorText(free.error, t)}</RetryError>
        ),
      )}
      {part(
        "no-supervisor",
        t("panel.seeAll.noSupervisor"),
        noSupervisor.ok ? (
          <MissingList rows={toMissingRows(noSupervisor.data)} total={totalOf(noSupervisor.meta, rowsOf(noSupervisor.data))} caption={t("panel.seeAll.noSupervisor")} />
        ) : (
          <RetryError>{errorText(noSupervisor.error, t)}</RetryError>
        ),
      )}
      {part(
        "no-guard",
        t("panel.seeAll.noGuard"),
        noGuard.ok ? (
          <MissingList rows={toMissingRows(noGuard.data)} total={totalOf(noGuard.meta, rowsOf(noGuard.data))} caption={t("panel.seeAll.noGuard")} />
        ) : (
          <RetryError>{errorText(noGuard.error, t)}</RetryError>
        ),
      )}
    </Section>
  );
}
