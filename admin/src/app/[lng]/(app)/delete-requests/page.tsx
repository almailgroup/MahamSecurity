import { ComingSoon } from "@/components/ui/coming-soon";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { canAccess, featureAccess, pageAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { requireAccess } from "@/server/auth";

export const generateMetadata = pageMetadata("deleteRequests");

/**
 * Account delete requests (the old "Employee activation requests" screen): `?who=company` (everyone)
 * and `?who=sub-admin` (the platform owner only). The lists come in a later batch.
 */
export default async function DeleteRequestsPage({ searchParams }: { searchParams: Promise<{ who?: string }> }) {
  const access = await requireAccess(pageAccess.deleteRequests);
  if (!access.allowed) return <NoAccess />;
  const { who } = await searchParams;
  const view = who === "sub-admin" ? "sub-admin" : "company";
  const canSeeSubAdmins = canAccess(access.viewer, featureAccess.deleteRequestsSubAdmin);
  if (view === "sub-admin" && !canSeeSubAdmins) return <NoAccess />;

  const { t, locale } = await getI18n();
  const views = [
    { id: "company", label: t("deleteRequests.company") },
    ...(canSeeSubAdmins ? [{ id: "sub-admin", label: t("deleteRequests.subAdmin") }] : []),
  ];
  return (
    <>
      <PageHeader title={t("pages.deleteRequests.title")} description={t("pages.deleteRequests.description")} />
      {views.length > 1 ? (
        <nav aria-label={t("deleteRequests.whoLabel")} className="mb-6 flex flex-wrap gap-3">
          {views.map((entry) => (
            <ButtonLink
              key={entry.id}
              href={`${localizePath(locale, "/delete-requests")}?who=${entry.id}`}
              variant={entry.id === view ? "primary" : "secondary"}
              size="md"
              aria-current={entry.id === view ? "page" : undefined}
            >
              {entry.label}
            </ButtonLink>
          ))}
        </nav>
      ) : null}
      <ComingSoon title={t("common.comingSoon")} detail={t("common.comingSoonDetail")} />
    </>
  );
}
