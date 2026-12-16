"use client";

import { useState } from "react";

import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { useI18n } from "@/i18n/client";
import { isHtmlEmpty } from "@/lib/content/html";
import { isRtlLang, type ContentLang, type LangText } from "@/lib/content/languages";

import { HtmlView } from "./html-view";

/**
 * A saved text in each of its languages, one at a time, as people see it. `html` must already be
 * cleaned on the server. Opens in the page's language when it is written in it, else English.
 */
export function TextByLanguage({
  titles,
  html,
  langs,
  plain = false,
}: {
  titles?: LangText;
  html: LangText;
  langs: readonly ContentLang[];
  /** Plain text (notifications), shown as typed. */
  plain?: boolean;
}) {
  const { t, locale } = useI18n();
  const written = (lang: ContentLang) => Boolean(titles?.[lang]?.trim()) || (plain ? Boolean(html[lang].trim()) : !isHtmlEmpty(html[lang]));
  const start = langs.find((lang) => lang === locale && written(lang)) ?? (written("en") ? "en" : (langs.find(written) ?? "en"));
  const [lang, setLang] = useState<ContentLang>(start);
  const dir = isRtlLang(lang) ? "rtl" : "ltr";

  return (
    <div className="flex flex-col gap-4">
      <SegmentedChoice
        name="text-language"
        legend={t("content.details.language")}
        value={lang}
        onValueChange={(value) => setLang(value as ContentLang)}
        options={langs.map((code) => ({ value: code, label: t(`content.langs.${code}`) }))}
      />
      {written(lang) ? (
        <article className="flex flex-col gap-3">
          {titles?.[lang]?.trim() ? (
            <h3 lang={lang} dir={dir} className="text-heading font-bold text-fg">
              {titles[lang]}
            </h3>
          ) : null}
          {plain ? (
            <p lang={lang} dir={dir} className="text-body whitespace-pre-line text-fg">
              {html[lang]}
            </p>
          ) : (
            <HtmlView html={html[lang]} lang={lang} />
          )}
        </article>
      ) : (
        <p className="text-body text-fg-muted">{t("content.details.notWritten", { lang: t(`content.langs.${lang}`) })}</p>
      )}
    </div>
  );
}
