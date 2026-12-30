import Link from "next/link";

import { AreaLink } from "@/components/companies/area-link";
import { RetryError } from "@/components/companies/retry-error";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { canAccess, featureAccess, pageAccess } from "@/config/access";
import { dashboardAccess } from "@/config/company-access";
import { menu, visibleMenu } from "@/config/menu";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { ymdInZone, DEFAULT_ZONE } from "@/lib/companies/dates";
import { formatCount, formatKwd, monthNames } from "@/lib/companies/format";
import { firstParam, pageCount, readPage, type SearchParams } from "@/lib/companies/list";
import { requireAccess } from "@/server/auth";
import {
  imageAddresses,
  loadCompanyPage,
  loadDashboardTotals,
  loadPendingDeleteRequests,
  loadRevenue,
} from "@/server/companies";

import { NewestCompanies } from "./newest-companies";
import { RevenueBars } from "./revenue-bars";
import { SosAlerts } from "./sos-alerts";
import { YearChoice } from "./year-choice";

export const generateMetadata = pageMetadata("dashboard");

const NEWEST_PAGE_SIZE = 5;

/** A big number in a card; the whole card is a link when `href` is given. */
function Counter({
  label,
  value,
  detail,
  href,
  linkLabel,
}: {
  label: string;
  value: string;
  detail: string[];
  href?: string;
  linkLabel?: string;
}) {
  const body = (
    <>
      <span className="text-label font-medium text-fg-muted">{label}</span>
      <span className="text-title font-bold text-fg tabular-nums">{value}</span>
      {detail.map((line) => (
        <span key={line} className="text-caption text-fg-muted">
          {line}
        </span>
      ))}
      {href && linkLabel ? (
        <span className="mt-auto pt-2 text-body font-semibold text-brand underline">{linkLabel}</span>
      ) : null}
    </>
  );
  const box = "flex min-h-36 flex-col gap-1 rounded-card border border-outline bg-surface-muted/60 p-5";
  return href ? (
    <Link href={href} className={`${box} transition-colors hover:border-brand hover:bg-brand-soft focus-visible:border-brand`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

/** A "needs your attention" card: the number, what it is, and a View button when the list may be opened. */
function AttentionCard({
  title,
  help,
  detail,
  href,
  linkLabel,
  count,
}: {
  title: string;
  help: string;
  detail?: string;
  href: string | null;
  linkLabel: string;
  count: number;
}) {
  return (
    <div
      className={`relative flex flex-col gap-3 overflow-hidden rounded-card border p-5 sm:p-6 ${
        count > 0
          ? "border-outline-strong/35 bg-surface before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-pending"
          : "border-outline bg-surface-muted/60"
      }`}
    >
      <p className="text-heading font-semibold text-fg">{title}</p>
      <p className="text-body text-fg-muted">{help}</p>
      {detail ? <p className="text-body text-fg">{detail}</p> : null}
      {href ? (
        <AreaLink
          href={href}
          icon="forward"
          variant={count > 0 ? "primary" : "secondary"}
          size="md"
          className="mt-auto self-start"
        >
          {linkLabel}
        </AreaLink>
      ) : null}
    </div>
  );
}

/**
 * The start page. Platform owner and sub admins with `admin_dashboard`: what needs attention first
 * (SOS alerts arriving now, open company support tickets, account delete requests), then the
 * totals, the revenue by month and the newest companies. Others: a short welcome and their pages.
 */
export default async function DashboardPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(pageAccess.dashboard);
  const { session, viewer } = access;
  const i18n = await getI18n();
  const { t, locale, intlLocale } = i18n;
  const firstName = session.user.name.split(/\s+/)[0] || session.user.name;
  const heading = t("home.greeting", { name: firstName });

  if (!canAccess(viewer, dashboardAccess.body)) {
    const groups = visibleMenu(menu, viewer)
      .map((group) => ({ ...group, items: group.items.filter((entry) => entry.id !== "dashboard") }))
      .filter((group) => group.items.length > 0);
    return (
      <>
        <PageHeader title={heading} description={t("dashboard.welcome.intro")} />
        <Section title={t("dashboard.welcome.pages")}>
          {groups.length === 0 ? (
            <p className="text-body text-fg">{t("dashboard.welcome.none")}</p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {groups.flatMap((group) =>
                group.items.map((entry) => (
                  <li key={entry.id}>
                    <AreaLink
                      href={localizePath(locale, entry.href)}
                      icon="forward"
                      variant="secondary"
                      className="w-full justify-between"
                    >
                      {t(entry.labelKey)}
                    </AreaLink>
                  </li>
                )),
              )}
            </ul>
          )}
        </Section>
      </>
    );
  }

  const query = await searchParams;
  const thisYear = Number(ymdInZone(new Date(), DEFAULT_ZONE).slice(0, 4));
  const year = firstParam(query.year) === String(thisYear - 1) ? thisYear - 1 : thisYear;
  const can = {
    companies: canAccess(viewer, dashboardAccess.companies),
    support: canAccess(viewer, dashboardAccess.support),
    deleteRequests: canAccess(viewer, dashboardAccess.deleteRequests),
    subAdminRequests: canAccess(viewer, featureAccess.deleteRequestsSubAdmin),
    sos: canAccess(viewer, dashboardAccess.sos),
  };
  const newestPage = readPage(firstParam(query.cpage));

  const [totals, revenue, requests, newest] = await Promise.all([
    loadDashboardTotals(),
    loadRevenue(year),
    can.deleteRequests ? loadPendingDeleteRequests() : Promise.resolve(null),
    can.companies
      ? loadCompanyPage({ search: "", status: "", page: newestPage, limit: NEWEST_PAGE_SIZE })
      : Promise.resolve(null),
  ]);

  const number = (value: number) => formatCount(value, intlLocale);
  const companiesHref = localizePath(locale, "/companies");
  const ticketCount = totals.ok ? totals.value.openTickets : 0;
  const requestCount = requests?.ok ? requests.value.total : 0;

  const months = monthNames(intlLocale, "long");
  const amounts = revenue.ok ? revenue.value : [];
  const yearTotal = amounts.reduce((sum, amount) => sum + amount, 0);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={heading} description={t("dashboard.intro")} />

      {can.sos ? <SosAlerts sosHref={localizePath(locale, "/sos")} /> : null}

      <Section
        title={t("dashboard.attention.title")}
        description={totals.ok && ticketCount + requestCount === 0 ? t("dashboard.attention.nothing") : undefined}
      >
        {!totals.ok && (requests === null || !requests.ok) ? (
          <RetryError>{errorText(totals.error, t)}</RetryError>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {totals.ok ? (
              <AttentionCard
                count={ticketCount}
                title={t("dashboard.attention.tickets", { count: ticketCount })}
                help={t("dashboard.attention.ticketsHelp")}
                href={can.support ? localizePath(locale, "/support?status=open") : null}
                linkLabel={t("dashboard.attention.viewTickets")}
              />
            ) : null}
            {requests?.ok ? (
              <AttentionCard
                count={requestCount}
                title={t("dashboard.attention.deleteRequests", { count: requestCount })}
                help={t("dashboard.attention.deleteRequestsHelp")}
                detail={
                  can.subAdminRequests && requestCount > 0
                    ? t("dashboard.attention.deleteRequestsSplit", {
                        companies: number(requests.value.companies),
                        subAdmins: number(requests.value.subAdmins),
                      })
                    : undefined
                }
                href={localizePath(locale, "/delete-requests")}
                linkLabel={t("dashboard.attention.viewDeleteRequests")}
              />
            ) : null}
          </div>
        )}
      </Section>

      <Section title={t("dashboard.totals.title")} description={t("dashboard.totals.note")}>
        {totals.ok ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Counter
              label={t("dashboard.totals.companies")}
              value={number(totals.value.companies)}
              detail={[t("dashboard.totals.today", { count: totals.value.companiesToday })]}
              href={can.companies ? companiesHref : undefined}
              linkLabel={t("dashboard.totals.open")}
            />
            <Counter
              label={t("dashboard.totals.siteManagement")}
              value={number(totals.value.siteManagement)}
              detail={[t("dashboard.totals.today", { count: totals.value.siteManagementToday })]}
            />
            <Counter
              label={t("dashboard.totals.siteSupervisors")}
              value={number(totals.value.siteSupervisors)}
              detail={[t("dashboard.totals.today", { count: totals.value.siteSupervisorsToday })]}
            />
            <Counter
              label={t("dashboard.totals.employees")}
              value={number(totals.value.employees)}
              detail={[
                t("dashboard.totals.today", { count: totals.value.employeesToday }),
                t("dashboard.totals.activeEmployees", { count: number(totals.value.activeEmployees) }),
              ]}
            />
          </div>
        ) : (
          <RetryError>{errorText(totals.error, t)}</RetryError>
        )}
      </Section>

      <Section title={t("dashboard.revenue.title")} description={t("dashboard.revenue.description")}>
        <YearChoice year={year} thisYear={thisYear} />
        {revenue.ok ? (
          <>
            <p className="text-heading font-semibold text-fg">
              {t("dashboard.revenue.total", { year: String(year), amount: formatKwd(yearTotal, intlLocale) })}
            </p>
            {yearTotal === 0 ? <Notice>{t("dashboard.revenue.empty", { year: String(year) })}</Notice> : null}
            <RevenueBars
              months={months}
              amounts={months.map((_, index) => amounts[index] ?? 0)}
              labels={months.map((_, index) => formatKwd(amounts[index] ?? 0, intlLocale))}
              caption={t("dashboard.revenue.caption", { year: String(year) })}
              monthHeader={t("dashboard.revenue.month")}
              amountHeader={t("dashboard.revenue.amount")}
            />
          </>
        ) : (
          <RetryError>{errorText(revenue.error, t)}</RetryError>
        )}
      </Section>

      {newest ? (
        <Section id="newest-companies" title={t("dashboard.newest.title")}>
          {newest.ok ? (
            newest.rows.length === 0 ? (
              <p className="text-body text-fg">{t("dashboard.newest.empty")}</p>
            ) : (
              <NewestCompanies
                rows={newest.rows.map((company) => ({
                  id: company.id,
                  companyName: company.companyName,
                  ownerName: company.ownerName,
                  email: company.email,
                  active: company.active,
                  ...imageAddresses(company.photo),
                }))}
                page={newestPage}
                totalPages={pageCount(newest.meta.total, NEWEST_PAGE_SIZE)}
                companiesBase={companiesHref}
              />
            )
          ) : (
            <RetryError>{errorText(newest.error, t)}</RetryError>
          )}
          <AreaLink href={companiesHref} icon="forward" variant="secondary" size="md" className="self-start">
            {t("dashboard.newest.viewAll")}
          </AreaLink>
        </Section>
      ) : null}
    </div>
  );
}
