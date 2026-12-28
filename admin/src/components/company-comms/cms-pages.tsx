import "server-only";

import { FileText } from "lucide-react";

import { AreaLink } from "@/components/companies/area-link";
import { CmsEditor } from "@/components/content/cms-editor";
import { TextByLanguage } from "@/components/content/text-by-language";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { LoadFailed } from "@/components/time/page-parts";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { firstParam, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { cmsPage, CMS_PAGES, writtenLangs } from "@/lib/content/cms";
import { CONTENT_LANGS } from "@/lib/content/languages";
import { cleanLangHtml, loadCms } from "@/server/content";
import { commsPage } from "@/server/company-comms/page";

import { MissingItem } from "./parts";

/*
 * The company's own app pages (§7.5): privacy policy, terms and conditions and the end user
 * licence agreement that its employees, site supervisors and site management read in the apps.
 * Four languages each, at most 5000 characters. Viewing needs company_cms_page_view, saving also
 * company_cms_update (the owner always may).
 */

export async function CmsPagesPage({ id }: { id: "companyCms" }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const canEdit = page.can("cmsEdit");
  const loaded = await Promise.all(CMS_PAGES.map((entry) => loadCms(entry.type)));
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("companyComms.pages.appPages")} description={t("companyComms.cms.intro")} />
      <Notice>{t("companyComms.cms.where")}</Notice>
      <ul className="grid gap-4 md:grid-cols-3">
        {CMS_PAGES.map((entry, index) => {
          const result = loaded[index];
          const name = t(`cms.names.${entry.slug}`);
          return (
            <li key={entry.slug} className="flex flex-col gap-4 rounded-card border border-outline bg-surface p-5">
              <div className="flex items-start gap-3">
                <span className="flex size-12 flex-none items-center justify-center rounded-pill bg-surface-muted text-fg">
                  <FileText aria-hidden="true" className="size-6" strokeWidth={2.25} />
                </span>
                <div className="flex flex-col gap-1">
                  <h2 className="text-heading font-semibold text-fg">{name}</h2>
                  <p className="text-caption text-fg-muted">{result.ok ? t("cms.card.written", { count: writtenLangs(result.value) }) : t("cms.card.failed")}</p>
                </div>
              </div>
              <AreaLink
                href={`${page.base}/${entry.slug}`}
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
  );
}

export async function CmsEditPage({ id, params, searchParams }: { id: "companyCms"; params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const back = safeReturnPath(firstParam((await searchParams).from), page.base);
  const backLink = (
    <AreaLink href={back} icon="back" variant="secondary" size="md">
      {t("companyComms.pages.appPages")}
    </AreaLink>
  );
  const entry = cmsPage((await params).slug);
  if (!entry) return <MissingItem title={t("companyComms.pages.appPages")} action={backLink} text={t("companyComms.cms.notFound")} />;
  const name = t(`cms.names.${entry.slug}`);
  const loaded = await loadCms(entry.type);
  if (!loaded.ok) return <LoadFailed title={name} message={errorText(loaded.error, t)} action={backLink} />;
  const canEdit = page.can("cmsEdit");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={name} description={t("companyComms.cms.where")} action={backLink} />
      {canEdit ? (
        <CmsEditor slug={entry.slug} initial={loaded.value} backHref={back} intro={t("companyComms.cms.editorIntro")} />
      ) : (
        <div className="flex max-w-4xl flex-col gap-6">
          <Notice>{t("companyComms.cms.readOnly")}</Notice>
          <div className="rounded-card border border-outline bg-surface p-5 sm:p-6">
            <TextByLanguage html={cleanLangHtml(loaded.value)} langs={CONTENT_LANGS} />
          </div>
        </div>
      )}
    </div>
  );
}
