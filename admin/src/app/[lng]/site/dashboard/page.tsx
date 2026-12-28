import { RetryError } from "@/components/companies/retry-error";
import { CardGrid, CountCard, TodayGroup } from "@/components/panel/panel-dashboard";
import { panelMetadata } from "@/components/panel/panel-metadata";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { formatCount } from "@/lib/companies/format";
import { todayCounts, toSiteTotals, type Summary } from "@/lib/panel/dashboard";
import { pageApi } from "@/server/api/client";
import { requirePanelPage } from "@/server/panel";

export const generateMetadata = panelMetadata("siteDashboard");

/**
 * The Site Management dashboard (people inventory §3.1, site variant): today's attendance at the
 * site, then its employees and visitors. Live SOS alerts show in the panel's banner.
 */
export default async function SiteDashboardPage() {
  const { session } = await requirePanelPage("siteDashboard");
  const { t, locale, intlLocale } = await getI18n();
  const [totals, summary] = await Promise.all([
    pageApi<unknown>("/dashboard/get-dashboard"),
    pageApi<Summary>("/dashboard/today-attendance-summary"),
  ]);
  const number = (value: number) => formatCount(value, intlLocale);
  const counts = totals.ok ? toSiteTotals(totals.data) : null;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={t("panel.greeting", { name: session.user.name })} description={t("panel.dashboard.introSite")} />

      <Section id="today" title={t("panel.dashboard.today")} description={t("panel.dashboard.todayHelp")}>
        {summary.ok ? (
          <>
            <TodayGroup panel="site" workforce="employee" counts={todayCounts(summary.data, "employee")} />
            <TodayGroup panel="site" workforce="siteSupervisor" counts={todayCounts(summary.data, "siteSupervisor")} />
          </>
        ) : (
          <RetryError>{errorText(summary.error, t)}</RetryError>
        )}
      </Section>

      <Section id="totals" title={t("panel.dashboard.totals")}>
        {counts ? (
          <CardGrid>
            <CountCard
              label={t("panel.dashboard.employees")}
              value={number(counts.employees)}
              detail={[t("panel.dashboard.active", { count: number(counts.activeEmployees) })]}
              href={localizePath(locale, "/site/employees")}
              sameTab
              accessibleLabel={t("companyPeople.dashboard.openList", { count: counts.employees, label: t("panel.dashboard.employees") })}
            />
            <CountCard
              label={t("panel.dashboard.visitors")}
              value={number(counts.visitors)}
              detail={[t("panel.dashboard.newToday", { count: counts.visitorsToday })]}
            />
          </CardGrid>
        ) : (
          <RetryError>{errorText(totals.ok ? { kind: "network" } : totals.error, t)}</RetryError>
        )}
      </Section>
    </div>
  );
}
