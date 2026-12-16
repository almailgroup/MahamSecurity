import { notFound } from "next/navigation";

import { AreaLink } from "@/components/companies/area-link";
import { RetryError } from "@/components/companies/retry-error";
import { CmsEditor } from "@/components/content/cms-editor";
import { TextByLanguage } from "@/components/content/text-by-language";
import { NoAccess } from "@/components/shell/no-access";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess } from "@/config/access";
import { cmsAccess } from "@/config/content-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { cmsPage } from "@/lib/content/cms";
import { CONTENT_LANGS } from "@/lib/content/languages";
import { requireAccess } from "@/server/auth";
import { cleanLangHtml, loadCms } from "@/server/content";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { t } = await getI18n();
  const page = cmsPage((await params).slug);
  return { title: page ? t(`cms.names.${page.slug}`) : t("pages.pages.title") };
}

/** One website page: the editor for people who may change it, the text for the others. */
export default async function WebsitePagePage({ params }: { params: Promise<{ slug: string }> }) {
  const access = await requireAccess(cmsAccess.view);
  if (!access.allowed) return <NoAccess />;
  const page = cmsPage((await params).slug);
  if (!page) notFound();
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/pages");
  const canEdit = canAccess(access.viewer, cmsAccess.edit);
  const loaded = await loadCms(page.type);

  return (
    <div className="flex flex-col">
      <AreaLink href={base} icon="back" variant="ghost" size="md" className="mb-4 self-start">
        {t("pages.pages.title")}
      </AreaLink>
      <PageHeader title={t(`cms.names.${page.slug}`)} description={t("cms.where")} />
      {!loaded.ok ? (
        <RetryError>{errorText(loaded.error, t)}</RetryError>
      ) : canEdit ? (
        <CmsEditor slug={page.slug} initial={loaded.value} backHref={base} />
      ) : (
        <div className="flex max-w-4xl flex-col gap-6">
          <Notice>{t("cms.editor.readOnly")}</Notice>
          <div className="rounded-card border border-outline bg-surface p-5 sm:p-6">
            <TextByLanguage html={cleanLangHtml(loaded.value)} langs={CONTENT_LANGS} />
          </div>
        </div>
      )}
    </div>
  );
}
