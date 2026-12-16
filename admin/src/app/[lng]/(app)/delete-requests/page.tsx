import { redirect } from "next/navigation";

import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { RetryError } from "@/components/team/retry-error";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess, featureAccess, isOwner, pageAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { positiveCount, type AttendanceSummary } from "@/lib/menu-counts";
import {
  adminStatusParam,
  readStatusFilter,
  requesterOf,
  toRequestRows,
  type Who,
} from "@/lib/team/delete-requests";
import { isoDay } from "@/lib/team/dates";
import { first, listHref, pageCount, readListParams, readMeta, searchPattern, type SearchParams } from "@/lib/team/list-params";
import { pageApi } from "@/server/api/client";
import { requireAccess } from "@/server/auth";

import { RequestList, type RequestFilters } from "./request-list";

export const generateMetadata = pageMetadata("deleteRequests");

/**
 * Account delete requests (the old "Employee activation requests" screen): `?who=company` (everyone)
 * and `?who=sub-admin` (the platform owner only). Requests waiting for a decision come first.
 */
export default async function DeleteRequestsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(pageAccess.deleteRequests);
  if (!access.allowed) return <NoAccess />;
  const params = await searchParams;
  const who: Who = first(params.who) === "sub-admin" ? "sub-admin" : "company";
  const viewer = access.viewer;
  const canSeeSubAdmins = canAccess(viewer, featureAccess.deleteRequestsSubAdmin);
  if (who === "sub-admin" && !canSeeSubAdmins) return <NoAccess />;

  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/delete-requests");
  const { page, limit, search } = readListParams(params);
  const filters: RequestFilters = {
    who,
    status: readStatusFilter(first(params.status)),
    search,
    start: isoDay(first(params.start)),
    end: isoDay(first(params.end)),
    page,
    limit,
  };
  const address = (values: Partial<RequestFilters>) => {
    const next = { ...filters, ...values };
    return listHref(base, { ...next, status: next.status === "waiting" ? "" : next.status });
  };

  const [result, summary] = await Promise.all([
    pageApi<unknown>("/user/account-delete-request-list", {
      query: {
        page,
        limit,
        search: search ? searchPattern(search) : undefined,
        adminStatus: adminStatusParam(filters.status),
        requesterUserType: requesterOf[who],
        startDate: filters.start || undefined,
        endDate: filters.end || undefined,
      },
    }),
    pageApi<AttendanceSummary>("/dashboard/today-attendance-summary"),
  ]);
  const rows = result.ok ? toRequestRows(result.data) : [];
  const meta = readMeta(result.ok ? result.meta : null, { page, limit }, rows.length);
  if (result.ok && rows.length === 0 && page > 1 && meta.total > 0) redirect(address({ page: pageCount(meta.total, limit) }));

  const counts = summary.ok ? summary.data : null;
  const tabs = [
    { who: "company" as const, href: address({ who: "company", page: 1 }), waiting: positiveCount(counts?.pendingAccountDeleteRequestsCompany) },
    ...(canSeeSubAdmins
      ? [{ who: "sub-admin" as const, href: address({ who: "sub-admin", page: 1 }), waiting: positiveCount(counts?.pendingAccountDeleteRequestsSubAdmin) }]
      : []),
  ];
  const accountHref =
    who === "company"
      ? canAccess(viewer, pageAccess.companies)
        ? localizePath(locale, "/companies")
        : null
      : canAccess(viewer, pageAccess.subAdmins)
        ? localizePath(locale, "/sub-admins")
        : null;

  return (
    <>
      <PageHeader title={t("pages.deleteRequests.title")} description={t("pages.deleteRequests.description")} />
      {result.ok ? (
        <RequestList
          rows={rows}
          meta={meta}
          filters={filters}
          viewer={{ id: access.session.user.id, isOwner: isOwner(viewer) }}
          tabs={tabs}
          accountHref={accountHref}
        />
      ) : (
        <RetryError>{t("deleteRequests.loadFailed")}</RetryError>
      )}
    </>
  );
}
