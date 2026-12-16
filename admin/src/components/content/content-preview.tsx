"use client";

import { useEffect, useState } from "react";

import { Notice } from "@/components/ui/notice";
import { useI18n } from "@/i18n/client";
import { isHtmlEmpty } from "@/lib/content/html";
import { isRtlLang, type ContentLang } from "@/lib/content/languages";
import { previewHtml } from "@/server/actions/content";

import { HtmlView } from "./html-view";

/**
 * What people will see: the title and the text, cleaned on the server exactly like the pages that
 * show it. Shown in place of the fields while "Preview" is on.
 */
export function ContentPreview({ title, html, lang }: { title?: string; html: string; lang: ContentLang }) {
  const { t } = useI18n();
  const [shown, setShown] = useState<{ source: string; html: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const empty = isHtmlEmpty(html) && !title?.trim();

  useEffect(() => {
    if (empty) return;
    let live = true;
    previewHtml({ html })
      .then((result) => {
        if (!live) return;
        if (result.ok) {
          setShown({ source: html, html: result.data.html });
          setFailed(false);
        } else setFailed(true);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [html, empty]);

  return (
    <section
      aria-label={t("content.preview.title")}
      className="flex flex-col gap-3 rounded-card border-2 border-dashed border-outline-strong bg-bg p-4 sm:p-6"
    >
      <p className="text-caption font-semibold text-fg-muted">{t("content.preview.title")}</p>
      {empty ? (
        <p className="text-body text-fg-muted">{t("content.preview.empty", { lang: t(`content.langs.${lang}`) })}</p>
      ) : (
        <article className="flex flex-col gap-3" aria-busy={shown?.source !== html || undefined}>
          {title?.trim() ? (
            <h3 lang={lang} dir={isRtlLang(lang) ? "rtl" : "ltr"} className="text-heading font-bold text-fg">
              {title.trim()}
            </h3>
          ) : null}
          {failed ? <Notice kind="error">{t("content.preview.failed")}</Notice> : null}
          {shown ? <HtmlView html={shown.html} lang={lang} /> : <p className="text-fg-muted">{t("common.loading")}</p>}
        </article>
      )}
    </section>
  );
}
