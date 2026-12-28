"use client";

import { Check, Eye, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { checkCms, CMS_TEXT_MAX, type CmsSlug } from "@/lib/content/cms";
import { hasImage, isHtmlEmpty } from "@/lib/content/html";
import { CONTENT_LANGS, type ContentLang, type LangText } from "@/lib/content/languages";
import { saveCmsPage } from "@/server/actions/cms";

import { ContentPreview } from "./content-preview";
import { LanguageTabs, type LangState } from "./language-tabs";
import { RichTextEditor } from "./rich-text-editor";
import { useContentForm, useLeaveWarning } from "./use-content-form";

const ORDER = CONTENT_LANGS.map((lang) => `text.${lang}`);

/** One website page in four languages, with a preview and one Save for all four. */
export function CmsEditor({
  slug,
  initial,
  backHref,
  intro,
}: {
  slug: CmsSlug;
  initial: LangText;
  backHref: string;
  /** The note above the languages (a company's pages show in its apps, C6). Default: the website's. */
  intro?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [text, setText] = useState<LangText>(initial);
  const [lang, setLang] = useState<ContentLang>("en");
  const [previewing, setPreviewing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const form = useContentForm(`cms-${slug}`, ORDER, setLang);
  useLeaveWarning(dirty && !form.pending);

  const states = useMemo(() => {
    const out = {} as Record<ContentLang, LangState>;
    for (const code of CONTENT_LANGS) {
      out[code] = { filled: !isHtmlEmpty(text[code]) || hasImage(text[code]), problem: Boolean(form.errors[`text.${code}`]) };
    }
    return out;
  }, [text, form.errors]);

  const save = () => {
    if (!form.check(checkCms(text))) return;
    form.startTransition(async () => {
      const result = await saveCmsPage({ slug, text });
      if (!result.ok) {
        form.fail(result.error);
        return;
      }
      setDirty(false);
      if (result.message) toast.success(result.message);
      router.push(backHref);
    });
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      className="flex max-w-4xl flex-col gap-6 rounded-card border border-outline bg-surface p-5 sm:p-6"
    >
      <LanguageTabs active={lang} onChange={setLang} states={states} required={CONTENT_LANGS} note={intro ?? t("cms.editor.intro")}>
        {(code) =>
          previewing ? (
            <ContentPreview html={text[code]} lang={code} />
          ) : (
            <RichTextEditor
              key={`cms-${code}`}
              id={form.fieldId(`text.${code}`)}
              label={t("cms.editor.text")}
              help={t("cms.editor.textHelp", { max: CMS_TEXT_MAX })}
              error={form.errors[`text.${code}`]}
              value={text[code]}
              onChange={(html) => {
                setText((current) => ({ ...current, [code]: html }));
                setDirty(true);
                form.clear(`text.${code}`);
              }}
              lang={code}
              max={CMS_TEXT_MAX}
            />
          )
        }
      </LanguageTabs>
      <div>
        <Button type="button" variant="secondary" size="md" icon={previewing ? Pencil : Eye} onClick={() => setPreviewing(!previewing)}>
          {previewing ? t("content.preview.hide") : t("content.preview.show")}
        </Button>
      </div>
      {form.count > 0 ? <Notice kind="error">{t("content.form.checkFields", { count: form.count })}</Notice> : null}
      <FormProblem problem={form.problem} onRetry={save} retrying={form.pending} />
      <ButtonRow>
        <Button type="submit" size="lg" icon={Check} busy={form.pending}>
          {t("cms.editor.save")}
        </Button>
        <AreaLink href={backHref} variant="secondary">
          {t("cms.editor.cancel")}
        </AreaLink>
      </ButtonRow>
    </form>
  );
}
