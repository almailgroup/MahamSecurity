import { FileText } from "lucide-react";

import { HtmlView } from "@/components/content/html-view";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { getI18n } from "@/i18n/server";
import { cn } from "@/lib/cn";
import { CMS_PAGES, type CmsSlug } from "@/lib/content/cms";
import { isHtmlEmpty } from "@/lib/content/html";
import { legalHref, legalPage, legalTitleKey, TEXT_LANG_NAMES, TEXT_LANGS, textLangOf } from "@/lib/public/legal";
import { TEXT_LANG_PARAM } from "@/lib/public/paths";
import { loadLegalText } from "@/server/public";

const linkClass =
  "inline-flex min-h-control-md items-center rounded-control px-3 text-body font-medium text-brand underline underline-offset-4 hover:bg-surface-muted";

/**
 * A public legal page (ops inventory §9.1): the Admin's text in the chosen language, cleaned on the
 * server. Plain links (full page loads), because the Hindi and Urdu addresses are shown by the proxy.
 */
export async function LegalPage({ slug, searchParams }: { slug: CmsSlug; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { t, locale } = await getI18n();
  const textLang = textLangOf((await searchParams)[TEXT_LANG_PARAM], locale);
  const page = legalPage(slug);
  const result = await loadLegalText(page.type, textLang);
  const html = result.ok ? result.html : "";
  const empty = result.ok && isHtmlEmpty(html);
  const others = CMS_PAGES.filter((entry) => entry.slug !== slug);

  return (
    <article className="flex flex-col gap-6">
      <nav aria-label={t("publicPages.languages")} className="flex flex-wrap gap-2">
        {TEXT_LANGS.map((lang) => {
          const current = lang === textLang;
          return (
            <a
              key={lang}
              href={legalHref(page, lang)}
              hrefLang={lang}
              lang={lang}
              aria-current={current ? "page" : undefined}
              className={cn(
                "inline-flex min-h-control-md items-center rounded-control border-2 px-4 text-label font-semibold",
                current ? "border-selected bg-selected text-on-selected" : "border-outline-strong bg-surface text-fg hover:bg-surface-muted",
              )}
            >
              {TEXT_LANG_NAMES[lang]}
            </a>
          );
        })}
      </nav>

      <h1 className="text-title font-bold text-fg">{t(legalTitleKey(slug))}</h1>

      {!result.ok ? (
        <Notice kind="error" action={<a href={legalHref(page, textLang)} className={linkClass}>{t("publicPages.legal.tryAgain")}</a>}>
          {t("publicPages.legal.failed")}
        </Notice>
      ) : empty ? (
        <EmptyState
          icon={FileText}
          action={
            textLang !== "en" ? (
              <a href={legalHref(page, "en")} hrefLang="en" className={linkClass}>
                {t("publicPages.legal.readInEnglish")}
              </a>
            ) : undefined
          }
        >
          <p className="font-semibold">{t("publicPages.legal.notAvailable")}</p>
          <p className="text-fg-muted">{t("publicPages.legal.notAvailableHelp")}</p>
        </EmptyState>
      ) : (
        <section aria-label={t("publicPages.legal.textIn", { language: TEXT_LANG_NAMES[textLang] })} className="rounded-card border border-outline bg-surface p-5 sm:p-8">
          <HtmlView html={html} lang={textLang} className="[&>*:first-child]:mt-0" />
        </section>
      )}

      <nav aria-label={t("publicPages.legal.otherPages")} className="flex flex-wrap gap-x-4 gap-y-1 border-t border-outline pt-4">
        {others.map((entry) => (
          <a key={entry.slug} href={legalHref(entry, textLang)} className={linkClass}>
            {t(legalTitleKey(entry.slug))}
          </a>
        ))}
      </nav>
    </article>
  );
}

/** The page title for the browser tab. */
export async function legalTitle(slug: CmsSlug): Promise<string> {
  const { t } = await getI18n();
  return t(legalTitleKey(slug));
}
