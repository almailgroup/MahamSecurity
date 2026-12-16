import { FileText } from "lucide-react";

import { AreaLink } from "@/components/companies/area-link";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess } from "@/config/access";
import { cmsAccess } from "@/config/content-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { CMS_PAGES, writtenLangs } from "@/lib/content/cms";
import { requireAccess } from "@/server/auth";
import { loadCms } from "@/server/content";

export const generateMetadata = pageMetadata("pages");

/** The three website pages, each with how many of the four languages are written. */
export default async function WebsitePagesPage() {
  const access = await requireAccess(cmsAccess.view);
  if (!access.allowed) return <NoAccess />;
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/pages");
  const canEdit = canAccess(access.viewer, cmsAccess.edit);
  const loaded = await Promise.all(CMS_PAGES.map((page) => loadCms(page.type)));

  return (
    <>
      <PageHeader title={t("pages.pages.title")} description={t("pages.pages.description")} />
      <div className="flex flex-col gap-6">
        <Notice>{t("cms.where")}</Notice>
        <ul className="grid gap-4 md:grid-cols-3">
          {CMS_PAGES.map((page, index) => {
            const result = loaded[index];
            const name = t(`cms.names.${page.slug}`);
            return (
              <li key={page.slug} className="flex flex-col gap-4 rounded-card border border-outline bg-surface p-5">
                <div className="flex items-start gap-3">
                  <span className="flex size-12 flex-none items-center justify-center rounded-pill bg-surface-muted text-fg">
                    <FileText aria-hidden="true" className="size-6" strokeWidth={2.25} />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h2 className="text-heading font-semibold text-fg">{name}</h2>
                    <p className="text-caption text-fg-muted">
                      {result.ok ? t("cms.card.written", { count: writtenLangs(result.value) }) : t("cms.card.failed")}
                    </p>
                  </div>
                </div>
                <AreaLink
                  href={`${base}/${page.slug}`}
                  icon={canEdit ? "edit" : "forward"}
                  variant={canEdit ? "primary" : "secondary"}
                  size="md"
                  className="mt-auto self-start"
                  ariaLabel={canEdit ? t("cms.card.editLabel", { name }) : t("cms.card.viewLabel", { name })}
                >
                  {canEdit ? t("cms.card.edit") : t("cms.card.view")}
                </AreaLink>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
