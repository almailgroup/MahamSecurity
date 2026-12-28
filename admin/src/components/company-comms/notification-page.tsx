import "server-only";

import { redirect } from "next/navigation";

import { NotificationList, type ShownNotification } from "@/app/[lng]/(app)/notifications/notification-list";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { FixedTimeZone } from "@/components/team/local-date-time";
import { LoadFailed } from "@/components/time/page-parts";
import { PageHeader } from "@/components/ui/page-header";
import { canPanelAccess, findPanelPage, panelPages } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/types";
import { errorText } from "@/lib/action-result";
import { firstParam, listHref, pageCount, readLimit, readMeta, readPage, type SearchParams } from "@/lib/companies/list";
import { companyKindWord, companyTargetPath } from "@/lib/company-comms/notifications";
import { toNotifications } from "@/lib/notifications/notifications";
import { pageApi } from "@/server/api/client";
import { commsPage } from "@/server/company-comms/page";

/**
 * The bell's page in the Company and Site panels: the Admin list (read, delete, read all, delete
 * all), with the panel's own kinds and each one opening its page in this panel when there is one.
 */
export async function NotificationsPage({ id, searchParams }: { id: "companyNotifications" | "siteNotifications"; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const query = await searchParams;
  const paging = { page: readPage(firstParam(query.page)), limit: readLimit(firstParam(query.limit)) };
  const { t, locale } = await getI18n();
  const title = t("companyComms.pages.notifications");
  const result = await pageApi<unknown>("/notification/list", { query: paging });
  if (!result.ok) return <LoadFailed title={title} message={errorText(result.error, t)} />;
  const rows = toNotifications(result.data, locale);
  const meta = readMeta(result.meta, paging, rows.length);
  if (rows.length === 0 && paging.page > 1 && meta.total > 0) redirect(listHref(page.base, { limit: paging.limit, page: pageCount(meta.total, paging.limit) }));

  const shown: ShownNotification[] = rows.map((row) => {
    const path = companyTargetPath(row, page.panel);
    const target = path ? findPanelPage(path) : null;
    const known = target !== null && panelPages[target].panel === page.panel;
    const allowed = known && canPanelAccess(page.viewer, panelPages[target].rule, page.panel);
    return {
      ...row,
      // A sent notification (48) shows its own title, like the Admin list.
      label: row.type === 48 && row.title ? row.title : t(`companyComms.notifications.kinds.${companyKindWord(row.type)}` as MessageKey),
      href: allowed && path ? localizePath(locale, path) : null,
      blocked: known && !allowed,
    };
  });

  return (
    <>
      <PageHeader title={title} description={t("companyComms.notifications.intro")} />
      <FixedTimeZone zone={page.zone}>
        <NotificationList rows={shown} meta={meta} page={paging.page} limit={paging.limit} />
      </FixedTimeZone>
    </>
  );
}
