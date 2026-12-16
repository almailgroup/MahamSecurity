import { redirect } from "next/navigation";

import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { RetryError } from "@/components/team/retry-error";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess, isOwner } from "@/config/access";
import { supportAccess } from "@/config/comms-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { filterValues, readTicketFilters, ticketQuery, toTickets } from "@/lib/support/tickets";
import { listHref, pageCount, readMeta, searchPattern, type SearchParams } from "@/lib/team/list-params";
import { pageApi } from "@/server/api/client";
import { requireAccess } from "@/server/auth";

import { TicketList } from "./ticket-list";

export const generateMetadata = pageMetadata("support");

/**
 * Support tickets (inventory-admin-comms §6): tickets raised by company owners and company staff.
 * The platform owner sees them all; a sub admin sees the tickets given to them or their role.
 * Filters live in the address, for example `?status=open` (the dashboard's button).
 */
export default async function SupportPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(supportAccess.list);
  if (!access.allowed) return <NoAccess />;
  const filters = readTicketFilters(await searchParams);
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/support");

  const result = await pageApi<unknown>("/support/list-ticket", {
    query: {
      page: filters.page,
      limit: filters.limit,
      search: filters.search ? searchPattern(filters.search) : undefined,
      ...ticketQuery(filters),
    },
  });
  const tickets = result.ok ? toTickets(result.data) : [];
  const meta = readMeta(result.ok ? result.meta : null, filters, tickets.length);
  if (result.ok && tickets.length === 0 && filters.page > 1 && meta.total > 0) {
    redirect(listHref(base, { ...filterValues(filters), page: pageCount(meta.total, filters.limit) }));
  }

  const viewer = access.viewer;
  return (
    <>
      <PageHeader
        title={t("pages.support.title")}
        description={isOwner(viewer) ? t("support.descriptionOwner") : t("support.descriptionSubAdmin")}
      />
      {result.ok ? (
        <TicketList
          tickets={tickets}
          meta={meta}
          filters={filters}
          base={base}
          can={{ assign: canAccess(viewer, supportAccess.assign) }}
        />
      ) : (
        <RetryError>{t("support.loadFailed")}</RetryError>
      )}
    </>
  );
}
