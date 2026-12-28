"use client";

import { Eye, Pencil, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { TextArea, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { roleNames, type AudienceScope, type AudienceValue, type RoleChoice } from "@/lib/content/audience";
import { isHtmlEmpty } from "@/lib/content/html";
import { CONTENT_LANGS, emptyLangText, type ContentLang, type LangText } from "@/lib/content/languages";
import {
  checkEmail,
  checkNotification,
  EMAIL_SUBJECT,
  EMAIL_TEXT,
  NOTIFICATION_TEXT,
  NOTIFICATION_TITLE,
} from "@/lib/content/sends";
import { sendEmail, sendNotification } from "@/server/actions/sends";

import { AttachmentsField, type FormFile } from "./attachments-field";
import { AudienceFields, type PeopleChoices } from "./audience-fields";
import { audienceWho, listWords } from "./audience-text";
import { ContentPreview } from "./content-preview";
import { langDir, LanguageTabs, type LangState } from "./language-tabs";
import { ReviewDialog } from "./review-dialog";
import { RichTextEditor } from "./rich-text-editor";
import type { SendKind } from "./send-list";
import { useContentForm, useLeaveWarning } from "./use-content-form";

/**
 * Send a notification or an email: who gets it, the text in all four languages (each person gets
 * their own language), attachments for emails, then a review with one sentence of who gets it and
 * "Send now". Nothing is scheduled; it goes at once.
 */
export function SendForm({
  kind,
  roles,
  backHref,
  base,
  scope = "admin",
  people,
}: {
  kind: SendKind;
  /** null: the role list could not be loaded. */
  roles: RoleChoice[] | null;
  backHref: string;
  /** The history page (for the sent email's page). */
  base: string;
  /** "company": a company sends to its own staff roles, sites, site supervisors or employees (C6). */
  scope?: AudienceScope;
  /** Company sends: who can be picked for each kind of account. */
  people?: PeopleChoices;
}) {
  const { t, intlLocale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const email = kind === "email";
  const idBase = `send-${kind}`;
  const headField = email ? "subject" : "title";
  const bodyField = email ? "body" : "text";
  const order = useMemo(
    () => ["audience", "owner", "people", ...CONTENT_LANGS.flatMap((lang) => [`${headField}.${lang}`, `${bodyField}.${lang}`])],
    [headField, bodyField],
  );

  const [audience, setAudience] = useState<AudienceValue>({ audience: "", owner: false, roles: [] });
  const [head, setHead] = useState<LangText>(emptyLangText());
  const [body, setBody] = useState<LangText>(emptyLangText());
  const [files, setFiles] = useState<FormFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [lang, setLang] = useState<ContentLang>("en");
  const [previewing, setPreviewing] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const form = useContentForm(idBase, order, setLang);
  useLeaveWarning(dirty || form.pending);

  const headLimits = email ? EMAIL_SUBJECT : NOTIFICATION_TITLE;
  const bodyLimits = email ? EMAIL_TEXT : NOTIFICATION_TEXT;

  const states = useMemo(() => {
    const out = {} as Record<ContentLang, LangState>;
    for (const code of CONTENT_LANGS) {
      out[code] = {
        filled: Boolean(head[code].trim()) && (email ? !isHtmlEmpty(body[code]) : Boolean(body[code].trim())),
        problem: Boolean(form.errors[`${headField}.${code}`] || form.errors[`${bodyField}.${code}`]),
      };
    }
    return out;
  }, [head, body, email, form.errors, headField, bodyField]);

  const problems = () =>
    email
      ? checkEmail({ ...audience, subject: head, body }, scope)
      : checkNotification({ ...audience, title: head, text: body }, scope);

  const submit = () => {
    if (uploading) {
      form.setProblem({ kind: "message", message: t("content.files.wait") });
      return;
    }
    if (form.check(problems())) setReviewing(true);
  };

  const send = () => {
    setReviewing(false);
    form.startTransition(async () => {
      if (email) {
        const result = await sendEmail({
          values: { ...audience, subject: head, body },
          files: files.map(({ key, name, type, size, thumbnail }) => ({ key, name, type, size, thumbnail })),
        });
        if (!result.ok) {
          form.fail(result.error);
          return;
        }
        setDirty(false);
        if (result.message) toast.success(result.message);
        router.push(result.data.id ? `${base}/${result.data.id}?from=${encodeURIComponent(backHref)}` : backHref);
        return;
      }
      const result = await sendNotification({ values: { ...audience, title: head, text: body } });
      if (!result.ok) {
        form.fail(result.error);
        return;
      }
      setDirty(false);
      if (result.message) toast.success(result.message);
      router.push(backHref);
    });
  };

  const changed = () => setDirty(true);
  const pickedNames =
    scope === "company" && audience.audience && audience.audience !== "company"
      ? (people?.[audience.audience] ?? []).filter((entry) => (audience.people ?? []).includes(entry.value)).map((entry) => entry.label)
      : [];
  const who = audience.audience
    ? audienceWho(t, intlLocale, audience.audience, audience.owner, roleNames(audience.roles, roles ?? []), scope, pickedNames)
    : "";
  const langs = listWords(
    CONTENT_LANGS.map((code) => t(`content.langs.${code}`)),
    intlLocale,
  );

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
            form.clear("people");
          }}
          roles={roles}
          mode="send"
          errors={{ audience: form.errors.audience, owner: form.errors.owner, people: form.errors.people }}
          scope={scope}
          people={people}
        />
      </Section>

      <Section title={t("content.form.texts")}>
        <LanguageTabs active={lang} onChange={setLang} states={states} required={CONTENT_LANGS} note={t("content.tabs.allRequired")}>
          {(code) =>
            previewing && email ? (
              <ContentPreview title={head[code]} html={body[code]} lang={code} />
            ) : (
              <>
                <TextField
                  key={`head-${code}`}
                  id={form.fieldId(`${headField}.${code}`)}
                  label={email ? t("sends.email.subject") : t("sends.notification.titleLabel")}
                  help={t(email ? "sends.email.subjectHelp" : "sends.notification.titleHelp", headLimits)}
                  error={form.errors[`${headField}.${code}`]}
                  value={head[code]}
                  onChange={(event) => {
                    const value = event.target.value;
                    setHead((current) => ({ ...current, [code]: value }));
                    changed();
                    form.clear(`${headField}.${code}`);
                  }}
                  lang={code}
                  dir={langDir(code)}
                  maxLength={headLimits.max}
                  autoComplete="off"
                />
                {email ? (
                  <RichTextEditor
                    key={`body-${code}`}
                    id={form.fieldId(`body.${code}`)}
                    label={t("sends.email.message")}
                    help={t("sends.email.messageHelp", { min: EMAIL_TEXT.min, max: EMAIL_TEXT.max })}
                    error={form.errors[`body.${code}`]}
                    value={body[code]}
                    onChange={(html) => {
                      setBody((current) => ({ ...current, [code]: html }));
                      changed();
                      form.clear(`body.${code}`);
                    }}
                    lang={code}
                    max={EMAIL_TEXT.max}
                  />
                ) : (
                  <div className="flex flex-col gap-1">
                    <TextArea
                      key={`text-${code}`}
                      id={form.fieldId(`text.${code}`)}
                      label={t("sends.notification.message")}
                      help={t("sends.notification.messageHelp", { min: bodyLimits.min, max: bodyLimits.max })}
                      error={form.errors[`text.${code}`]}
                      value={body[code]}
                      onChange={(event) => {
                        const value = event.target.value;
                        setBody((current) => ({ ...current, [code]: value }));
                        changed();
                        form.clear(`text.${code}`);
                      }}
                      lang={code}
                      dir={langDir(code)}
                      maxLength={bodyLimits.max}
                      rows={5}
                    />
                    <p className="text-caption text-fg-muted">
                      {t("content.editor.countOf", { count: body[code].trim().length, max: bodyLimits.max })}
                    </p>
                  </div>
                )}
              </>
            )
          }
        </LanguageTabs>
        {email ? (
          <div>
            <Button type="button" variant="secondary" size="md" icon={previewing ? Pencil : Eye} onClick={() => setPreviewing(!previewing)}>
              {previewing ? t("content.preview.hide") : t("content.preview.show")}
            </Button>
          </div>
        ) : null}
      </Section>

      {email ? (
        <Section title={t("content.files.label")}>
          <AttachmentsField
            area="email"
            files={files}
            onChange={(next) => {
              setFiles(next);
              changed();
            }}
            onBusyChange={setUploading}
          />
        </Section>
      ) : null}

      <Notice>{t(`sends.${kind}.sideEffect`)}</Notice>
      {email ? <Notice>{t("sends.email.slow")}</Notice> : null}
      {form.count > 0 ? <Notice kind="error">{t("sends.form.checkFields", { count: form.count })}</Notice> : null}
      {email && form.pending ? (
        <div role="status" aria-live="polite">
          <Notice>{t("sends.email.sending")}</Notice>
        </div>
      ) : null}
      <FormProblem problem={form.problem} onRetry={email ? undefined : submit} retrying={form.pending} />

      <ButtonRow>
        <Button type="submit" size="lg" icon={Send} busy={form.pending}>
          {t("sends.form.review")}
        </Button>
        <AreaLink href={backHref} variant="secondary">
          {t("sends.form.cancel")}
        </AreaLink>
      </ButtonRow>

      <ReviewDialog
        open={reviewing}
        sending
        title={t("sends.review.title")}
        confirmLabel={t("sends.review.confirm")}
        cancelLabel={t("sends.review.cancel")}
        busy={form.pending}
        onCancel={() => setReviewing(false)}
        onConfirm={send}
      >
        <p>{who ? t("sends.review.sentence", { who, langs }) : null}</p>
        {audience.audience && audience.audience !== "company" && scope === "admin" ? <p className="font-semibold">{t("sends.review.everyone")}</p> : null}
        <p className="text-fg-muted">{t(`sends.${kind}.sideEffect`)}</p>
        {email ? <p className="font-semibold">{t("sends.email.slow")}</p> : null}
      </ReviewDialog>
    </form>
  );
}
