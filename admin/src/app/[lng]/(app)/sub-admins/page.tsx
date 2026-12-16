import { redirect } from "next/navigation";

import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { RetryError } from "@/components/team/retry-error";
import { TeamLink } from "@/components/team/team-link";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess, featureAccess, pageAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { first, listHref, pageCount, readListParams, type SearchParams } from "@/lib/team/list-params";
import { readStatusFilter } from "@/lib/team/sub-admins";
import { requireAccess } from "@/server/auth";
import { loadSubAdminPage } from "@/server/team";

import { SubAdminList } from "./sub-admin-list";

export const generateMetadata = pageMetadata("subAdmins");

/** Sub admins: search, status filter and paging in the address; add, edit, turn on or off. */
export default async function SubAdminsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(pageAccess.subAdmins);
  if (!access.allowed) return <NoAccess />;
  const params = await searchParams;
  const { page, limit, search } = readListParams(params);
  const status = readStatusFilter(first(params.status));
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/sub-admins");
  const filters = { search, status, limit, page };

  const data = await loadSubAdminPage({ page, limit, search, status });
  // A page past the end (after a delete, or an old link) shows the last page instead.
  if (data && data.rows.length === 0 && page > 1 && data.meta.total > 0) {
    redirect(listHref(base, { ...filters, page: pageCount(data.meta.total, limit) }));
  }
  const here = listHref(base, filters);
  const canAdd = canAccess(access.viewer, featureAccess.subAdminAdd);

  return (
    <>
      <PageHeader
        title={t("pages.subAdmins.title")}
        description={t("pages.subAdmins.description")}
        action={
          canAdd ? (
            <TeamLink href={`${base}/new?from=${encodeURIComponent(here)}`} icon="add">
              {t("subAdmins.list.add")}
            </TeamLink>
          ) : null
        }
      />
      {data ? (
        <SubAdminList
          rows={data.rows}
          meta={data.meta}
          filters={filters}
          base={base}
          here={here}
          selfId={access.session.user.id}
          canEdit={canAccess(access.viewer, featureAccess.subAdminEdit)}
        />
      ) : (
        <RetryError>{t("subAdmins.list.loadFailed")}</RetryError>
      )}
    </>
  );
}
