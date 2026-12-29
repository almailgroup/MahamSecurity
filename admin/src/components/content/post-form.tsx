"use client";

import { Check, Eye, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { FieldHelp, SearchField, Select, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { cleanSearch } from "@/lib/companies/list";
import { roleNames, type AudienceScope, type AudienceValue, type RoleChoice } from "@/lib/content/audience";
import { isHtmlEmpty } from "@/lib/content/html";
import { CONTENT_LANGS, emptyLangText, pickLang, type ContentLang, type LangText } from "@/lib/content/languages";
import {
  checkPost,
  postKinds,
  TITLE_MAX,
  TITLE_MIN,
  type PolicyTemplate,
  type PostKind,
} from "@/lib/content/posts";
import { savePost } from "@/server/actions/content";

import { AttachmentsField, type FormFile } from "./attachments-field";
import { AudienceFields } from "./audience-fields";
import { audienceWho, listWords } from "./audience-text";
import { ContentPreview } from "./content-preview";
import { langDir, LanguageTabs, type LangState } from "./language-tabs";
import { ReviewDialog } from "./review-dialog";
import { RichTextEditor } from "./rich-text-editor";
import { useContentForm, useLeaveWarning } from "./use-content-form";

export type PostEntry = {
  id: string;
  audience: AudienceValue;
  title: LangText;
  description: LangText;
  files: FormFile[];
  template: { id: string; title: LangText } | null;
};

const FIELD_ORDER = [
  "audience",
  "owner",
  ...CONTENT_LANGS.flatMap((lang) => [`title.${lang}`, `description.${lang}`]),
];

/**
 * Add or edit a news item, announcement or policy on its own page: who gets it, the title and text
 * per language (with a preview), attachments and, for a new policy, a template. A new one is saved
 * after a short review of who gets it; after saving, back to the list with a message.
 */
export function PostForm({
  kind,
  entry,
  roles,
  templates,
  backHref,
  scope = "admin",
}: {
  kind: PostKind;
  entry?: PostEntry;
  /** null: the role list could not be loaded. */
  roles: RoleChoice[] | null;
  /** New policies: the templates (null when they could not be loaded). */
  templates?: PolicyTemplate[] | null;
  backHref: string;
  /** "company": a company writes for its own people (C6). */
  scope?: AudienceScope;
}) {
  const { t, locale, intlLocale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const config = postKinds[kind];
  const idBase = `post-${kind}`;
  const adding = !entry;

  const [audience, setAudience] = useState<AudienceValue>(entry?.audience ?? { audience: "", owner: false, roles: [] });
  const [title, setTitle] = useState<LangText>(entry?.title ?? emptyLangText());
  const [description, setDescription] = useState<LangText>(entry?.description ?? emptyLangText());
  const [files, setFiles] = useState<FormFile[]>(entry?.files ?? []);
  const [uploading, setUploading] = useState(false);
  const [template, setTemplate] = useState("");
  const [templateSearch, setTemplateSearch] = useState("");
  const [lang, setLang] = useState<ContentLang>("en");
  const [previewing, setPreviewing] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const form = useContentForm(idBase, FIELD_ORDER, setLang);
  useLeaveWarning(dirty && !form.pending);

  const values = { ...audience, title, description };

  const states = useMemo(() => {
    const out = {} as Record<ContentLang, LangState>;
    for (const code of CONTENT_LANGS) {
      out[code] = {
        filled: Boolean(title[code].trim()) && !isHtmlEmpty(description[code]),
        problem: Boolean(form.errors[`title.${code}`] || form.errors[`description.${code}`]),
      };
    }
    return out;
  }, [title, description, form.errors]);

  const changed = () => setDirty(true);

  const visibleTemplates = useMemo(() => {
    const search = cleanSearch(templateSearch).toLowerCase();
    const list = templates ?? [];
    if (!search) return list;
    return list.filter(
      (entry) =>
        entry.code.toLowerCase().includes(search) ||
        CONTENT_LANGS.some((code) => entry.title[code].toLowerCase().includes(search)),
    );
  }, [templates, templateSearch]);

  const chooseTemplate = (id: string) => {
    setTemplate(id);
    changed();
    const chosen = templates?.find((entry) => entry.id === id);
    if (!chosen) return;
    // Fill in the titles that are still empty with the template's titles.
    setTitle((current) => {
      const next = { ...current };
      for (const code of CONTENT_LANGS) if (!next[code].trim() && chosen.title[code].trim()) next[code] = chosen.title[code];
      return next;
    });
  };

  const save = () => {
    form.startTransition(async () => {
      const result = await savePost({
        kind,
        id: entry?.id,
        values,
        files: config.attachments ? files.map(({ key, name, type, size, thumbnail }) => ({ key, name, type, size, thumbnail })) : undefined,
        template: adding && config.template ? template : undefined,
      });
      if (!result.ok) {
        setReviewing(false);
        form.fail(result.error);
        return;
      }
      setDirty(false);
      if (result.message) toast.success(result.message);
      router.push(backHref);
    });
  };

  const submit = () => {
    if (uploading) {
      form.setProblem({ kind: "message", message: t("content.files.wait") });
      return;
    }
    if (!form.check(checkPost(kind, values, scope))) return;
    if (adding) setReviewing(true);
    else save();
  };

  const chosenRoles = roleNames(audience.roles, roles ?? []);
  const langsFilled = CONTENT_LANGS.filter((code) => title[code].trim()).map((code) => t(`content.langs.${code}`));
  const fixedTemplate = entry?.template ? pickLang(entry.template.title, locale) : "";

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex max-w-3xl flex-col gap-6"
    >
      <Section title={t("content.audience.legend")}>
        <AudienceFields
          idBase={idBase}
          value={audience}
          onChange={(next) => {
            setAudience(next);
            changed();
            form.clear("audience");
            form.clear("owner");
          }}
          roles={roles}
          mode="post"
          fixed={!adding}
          errors={{ audience: form.errors.audience, owner: form.errors.owner }}
          scope={scope}
        />
      </Section>

      {config.template && adding ? (
        <Section title={scope === "company" ? t("companyPolicies.form.templateSection") : t("content.form.template")}>
          <FieldHelp>{scope === "company" ? t("companyPolicies.form.templateHelp") : t("content.form.templateHelp")}</FieldHelp>
          {templates === null ? <Notice kind="error">{t("content.form.templatesFailed")}</Notice> : null}
          {templates && templates.length > 0 ? (
            <div className="flex flex-col gap-4">
              {templates.length > 8 ? (
                <SearchField
                  label={t("content.form.templateSearch")}
                  value={templateSearch}
                  onValueChange={setTemplateSearch}
                  autoComplete="off"
                />
              ) : null}
              <Select
                id={`${idBase}-template`}
                label={t("content.form.template")}
                value={template}
                onChange={(event) => chooseTemplate(event.target.value)}
                options={[
                  { value: "", label: t("content.form.templateNone") },
                  ...visibleTemplates.map((entry) => ({
                    value: entry.id,
                    label: `${pickLang(entry.title, locale) || entry.code} (${entry.code})`,
                  })),
                  // Keep the chosen one in the list while the search hides it.
                  ...(template && !visibleTemplates.some((entry) => entry.id === template)
                    ? (templates ?? [])
                        .filter((entry) => entry.id === template)
                        .map((entry) => ({ value: entry.id, label: `${pickLang(entry.title, locale) || entry.code} (${entry.code})` }))
                    : []),
                ]}
              />
              {templateSearch && visibleTemplates.length === 0 ? (
                <p className="text-caption text-fg-muted">{t("content.form.templateNoMatch", { search: cleanSearch(templateSearch) })}</p>
              ) : null}
            </div>
          ) : null}
        </Section>
      ) : null}
      {config.template && !adding && fixedTemplate ? <Notice>{t("content.form.templateFixed", { name: fixedTemplate })}</Notice> : null}

      <Section title={t("content.form.texts")}>
        <LanguageTabs
          active={lang}
          onChange={setLang}
          states={states}
          required={config.required}
          note={config.required.length === CONTENT_LANGS.length ? t("content.tabs.allRequired") : t("content.tabs.englishRequired")}
        >
          {(code) =>
            previewing ? (
              <ContentPreview title={title[code]} html={description[code]} lang={code} />
            ) : (
              <>
                <TextField
                  key={`title-${code}`}
                  id={form.fieldId(`title.${code}`)}
                  label={t("content.form.title")}
                  help={t("content.form.titleHelp", { min: TITLE_MIN, max: TITLE_MAX })}
                  error={form.errors[`title.${code}`]}
                  optional={!config.required.includes(code)}
                  value={title[code]}
                  onChange={(event) => {
                    const text = event.target.value;
                    setTitle((current) => ({ ...current, [code]: text }));
                    changed();
                    form.clear(`title.${code}`);
                  }}
                  lang={code}
                  dir={langDir(code)}
                  maxLength={TITLE_MAX}
                  autoComplete="off"
                />
                <RichTextEditor
                  key={`description-${code}`}
                  id={form.fieldId(`description.${code}`)}
                  label={t("content.form.description")}
                  help={t("content.form.descriptionHelp")}
                  error={form.errors[`description.${code}`]}
                  value={description[code]}
                  onChange={(html) => {
                    setDescription((current) => ({ ...current, [code]: html }));
                    changed();
                    form.clear(`description.${code}`);
                  }}
                  lang={code}
                />
              </>
            )
          }
        </LanguageTabs>
        <div>
          <Button type="button" variant="secondary" size="md" icon={previewing ? Pencil : Eye} onClick={() => setPreviewing(!previewing)}>
            {previewing ? t("content.preview.hide") : t("content.preview.show")}
          </Button>
        </div>
      </Section>

      {config.attachments ? (
        <Section title={t("content.files.label")}>
          <AttachmentsField
            area={kind}
            files={files}
            onChange={(next) => {
              setFiles(next);
              changed();
            }}
            onBusyChange={setUploading}
          />
        </Section>
      ) : null}

      <Notice>{scope === "company" && kind !== "policies" ? t(`companyComms.posts.${kind === "announcements" ? "announcements" : "news"}.sideEffect` as MessageKey) : adding ? t(`content.kinds.${kind}.sideEffect`) : t(`content.kinds.${kind}.sideEffectEdit`)}</Notice>
      {form.count > 0 ? (
        <Notice kind="error">{t("content.form.checkFields", { count: form.count })}</Notice>
      ) : null}
      <FormProblem problem={form.problem} onRetry={submit} retrying={form.pending} />

      <ButtonRow>
        <Button type="submit" size="lg" icon={Check} busy={form.pending && !reviewing}>
          {adding ? t("content.form.review") : t("content.form.save")}
        </Button>
        <AreaLink href={backHref} variant="secondary">
          {t("content.form.cancel")}
        </AreaLink>
      </ButtonRow>

      <ReviewDialog
        open={reviewing}
        title={t("content.review.title")}
        confirmLabel={t("content.review.confirm")}
        cancelLabel={t("content.review.cancel")}
        busy={form.pending}
        onCancel={() => setReviewing(false)}
        onConfirm={save}
      >
        <p>
          {audience.audience
            ? t("content.review.sentence", {
                who: audienceWho(t, intlLocale, audience.audience, audience.owner, audience.roles.includes("all") ? ["all"] : chosenRoles, scope),
                langs: listWords(langsFilled, intlLocale),
              })
            : null}
        </p>
        <p className="text-fg-muted">{scope === "company" && kind !== "policies" ? t(`companyComms.posts.${kind === "announcements" ? "announcements" : "news"}.sideEffect` as MessageKey) : t(`content.kinds.${kind}.sideEffect`)}</p>
      </ReviewDialog>
    </form>
  );
}
