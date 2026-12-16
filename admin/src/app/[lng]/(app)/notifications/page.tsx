import { redirect } from "next/navigation";

import { pageMetadata } from "@/components/shell/placeholder-page";
import { RetryError } from "@/components/team/retry-error";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess, pageAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { targetOf, toNotifications } from "@/lib/notifications/notifications";
import { listHref, pageCount, readListParams, readMeta, type SearchParams } from "@/lib/team/list-params";
import { pageApi } from "@/server/api/client";
import { requireAccess } from "@/server/auth";

import { NotificationList, type ShownNotification } from "./notification-list";

export const generateMetadata = pageMetadata("notifications");

/** The bell's page: newest first, unread ones marked, each opening its own page where there is one. */
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(pageAccess.notifications);
  if (!access.allowed) return null;
  const { page, limit } = readListParams(await searchParams);
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/notifications");
  const result = await pageApi<unknown>("/notification/list", { query: { page, limit } });
  const rows = result.ok ? toNotifications(result.data, locale) : [];
  const meta = readMeta(result.ok ? result.meta : null, { page, limit }, rows.length);
  if (result.ok && rows.length === 0 && page > 1 && meta.total > 0) redirect(listHref(base, { limit, page: pageCount(meta.total, limit) }));

  const shown: ShownNotification[] = rows.map((row) => {
    const target = targetOf(row);
    const allowed = target ? canAccess(access.viewer, pageAccess[target.page]) : false;
    return { ...row, href: target && allowed ? localizePath(locale, target.path) : null, blocked: Boolean(target) && !allowed };
  });

  return (
    <>
      <PageHeader title={t("pages.notifications.title")} description={t("pages.notifications.description")} />
      {result.ok ? <NotificationList rows={shown} meta={meta} page={page} limit={limit} /> : <RetryError>{t("notifications.loadFailed")}</RetryError>}
    </>
  );
}
