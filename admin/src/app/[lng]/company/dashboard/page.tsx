import { AreaLink } from "@/components/companies/area-link";
import { RetryError } from "@/components/companies/retry-error";
import { CardGrid, CountCard, NeedsAction, TodayGroup } from "@/components/panel/panel-dashboard";
import { panelMetadata } from "@/components/panel/panel-metadata";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { formatCount } from "@/lib/companies/format";
import { dashboardParts, pendingTiles, todayCounts, toCompanyTotals, type Summary } from "@/lib/panel/dashboard";
import { pageApi } from "@/server/api/client";
import { requirePanelPage } from "@/server/panel";

export const generateMetadata = panelMetadata("companyDashboard");

/**
 * The Company dashboard (people inventory §3.1), for the owner and staff with `company_dashboard`:
 * "Needs your action" first, then today's attendance and the totals; the tables are behind
 * "See all". Live SOS alerts show in the panel's banner.
 */
export default async function CompanyDashboardPage() {
  const { session, viewer } = await requirePanelPage("companyDashboard");
  const { t, locale, intlLocale } = await getI18n();
  const firstName = session.user.name.split(/\s+/)[0] || session.user.name;
  const heading = t("panel.greeting", { name: firstName });
  const parts = dashboardParts(viewer, "company");

  if (!parts.body) {
    return (
      <>
        <PageHeader title={heading} />
        <Notice kind="info">{t("panel.dashboard.noDashboard")}</Notice>
      </>
    );
  }

  const [totals, summary] = await Promise.all([
    pageApi<unknown>("/dashboard/get-dashboard"),
    pageApi<Summary>("/dashboard/today-attendance-summary"),
  ]);
  const number = (value: number) => formatCount(value, intlLocale);
  const counts = totals.ok ? toCompanyTotals(totals.data) : null;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={heading}
        description={t("panel.dashboard.intro")}
        action={
          parts.seeAll ? (
            <AreaLink href={localizePath(locale, "/company/dashboard/all")} icon="forward" variant="secondary" size="md">
              {t("panel.dashboard.seeAll")}
            </AreaLink>
          ) : undefined
        }
      />

      {summary.ok ? (
        <NeedsAction panel="company" tiles={pendingTiles(viewer, summary.data)} />
      ) : (
        <Section id="needs-action" title={t("panel.dashboard.needsAction")}>
          <RetryError>{errorText(summary.error, t)}</RetryError>
        </Section>
      )}

      {parts.today ? (
        <Section id="today" title={t("panel.dashboard.today")} description={t("panel.dashboard.todayHelp")}>
          {summary.ok ? (
            <>
              <TodayGroup panel="company" workforce="employee" counts={todayCounts(summary.data, "employee")} />
              <TodayGroup panel="company" workforce="siteSupervisor" counts={todayCounts(summary.data, "siteSupervisor")} />
            </>
          ) : (
            <RetryError>{errorText(summary.error, t)}</RetryError>
          )}
        </Section>
      ) : null}

      {parts.sites || parts.siteSupervisors || parts.employees ? (
        <Section id="totals" title={t("panel.dashboard.totals")}>
          {counts ? (
            <CardGrid>
              {parts.sites ? (
                <CountCard
                  label={t("panel.dashboard.siteManagement")}
                  value={number(counts.sites)}
                  detail={[t("panel.dashboard.newToday", { count: counts.sitesToday })]}
                  href={localizePath(locale, "/company/sites")}
                  sameTab
                  accessibleLabel={t("companyPeople.dashboard.openList", { count: counts.sites, label: t("panel.dashboard.siteManagement") })}
                />
              ) : null}
              {parts.siteSupervisors ? (
                <CountCard
                  label={t("panel.dashboard.siteSupervisors")}
                  value={number(counts.siteSupervisors)}
                  detail={[t("panel.dashboard.newToday", { count: counts.siteSupervisorsToday })]}
                  href={localizePath(locale, "/company/site-supervisors")}
                  sameTab
                  accessibleLabel={t("companyPeople.dashboard.openList", { count: counts.siteSupervisors, label: t("panel.dashboard.siteSupervisors") })}
                />
              ) : null}
              {parts.employees ? (
                <CountCard
                  label={t("panel.dashboard.employees")}
                  value={number(counts.employees)}
                  detail={[
                    t("panel.dashboard.active", { count: number(counts.activeEmployees) }),
                    t("panel.dashboard.newToday", { count: counts.employeesToday }),
                  ]}
                  href={localizePath(locale, "/company/employees")}
                  sameTab
                  accessibleLabel={t("companyPeople.dashboard.openList", { count: counts.employees, label: t("panel.dashboard.employees") })}
                />
              ) : null}
            </CardGrid>
          ) : !totals.ok ? (
            <RetryError>{errorText(totals.error, t)}</RetryError>
          ) : null}
        </Section>
      ) : null}
    </div>
  );
}
