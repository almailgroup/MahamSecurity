/**
 * Notifications to users and emails (inventory §3, backend sendNotification and sendEmail): the
 * history rows, the form check with the server's limits, and the body the server reads. Both take
 * the text in all four content languages (`contents`), and each person gets their own language.
 */
import type { MessageKey } from "@/i18n/types";

import { audienceFromWord, companyAudienceMissing, companyPeopleMissing, type Audience, type AudienceScope, type AudienceValue } from "./audience";
import { readStoredFiles, type StoredFile } from "./files";
import { plainLength } from "./html";
import { CONTENT_LANGS, emptyLangText, type LangText } from "./languages";

/* ---------------------------------------------------------------------------------------------- */
/* Limits                                                                                         */
/* ---------------------------------------------------------------------------------------------- */

/** sendNotificationCreateValidator: title 5–100, description 10–500 (trimmed), every language. */
export const NOTIFICATION_TITLE = { min: 5, max: 100 } as const;
export const NOTIFICATION_TEXT = { min: 10, max: 500 } as const;
/** sendEmailCreateValidator: subject 5–200, body 10–5000 characters of text and 50000 of HTML. */
export const EMAIL_SUBJECT = { min: 5, max: 200 } as const;
export const EMAIL_TEXT = { min: 10, max: 5000, htmlMax: 50_000 } as const;

/* ---------------------------------------------------------------------------------------------- */
/* History rows                                                                                   */
/* ---------------------------------------------------------------------------------------------- */

/** Ids the server writes in `selectedTargets` for "everyone of that kind" and for the owners. */
export const OWNER_TARGET = "__company_owner__";
const ALL_TARGETS = ["__all_guards__", "__all_sites__"];

export type SentTargets = { owner: boolean; everyone: boolean; names: string[] };

export function readTargets(value: unknown, ownerFlag: unknown): SentTargets {
  const rows = Array.isArray(value) ? value : [];
  const names: string[] = [];
  let owner = ownerFlag === true;
  let everyone = false;
  for (const row of rows) {
    if (typeof row !== "object" || row === null) continue;
    const id = String((row as Record<string, unknown>).id ?? "");
    const name = String((row as Record<string, unknown>).name ?? "").trim();
    if (id === OWNER_TARGET) owner = true;
    else if (ALL_TARGETS.includes(id)) everyone = true;
    else if (name) names.push(name);
  }
  return { owner, everyone, names };
}

type Base = {
  id: string;
  audience: Audience | null;
  targets: SentTargets;
  sentAt: string;
  recipients: number;
};

export type SentNotification = Base & { title: LangText; text: LangText };

export type SentEmail = Base & {
  subject: LangText;
  body: LangText;
  files: StoredFile[];
  sent: number;
  skipped: number;
  failed: number;
};

const record = (row: unknown) => (typeof row === "object" && row !== null ? (row as Record<string, unknown>) : {});
const count = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
};

function readContents(value: unknown, field: string): LangText {
  const contents = record(value);
  const out = emptyLangText();
  for (const lang of CONTENT_LANGS) {
    const item = record(contents[lang]);
    out[lang] = typeof item[field] === "string" ? (item[field] as string) : "";
  }
  return out;
}

function base(row: Record<string, unknown>): Base {
  return {
    id: typeof row._id === "string" ? row._id : "",
    audience: audienceFromWord(row.targetType),
    targets: readTargets(row.selectedTargets, row.targetOwner),
    sentAt: typeof row.createdAt === "string" ? row.createdAt : "",
    recipients: count(row.recipientCount ?? (Array.isArray(row.recipientIds) ? row.recipientIds.length : 0)),
  };
}

/** GET /send-notification/list rows. */
export function toSentNotification(row: unknown): SentNotification {
  const data = record(row);
  const title = readContents(data.contents, "title");
  const text = readContents(data.contents, "description");
  if (!title.en && typeof data.title === "string") title.en = data.title;
  if (!text.en && typeof data.description === "string") text.en = data.description;
  return { ...base(data), title, text };
}

/** GET /send-email/list rows. */
export function toSentEmail(row: unknown): SentEmail {
  const data = record(row);
  const subject = readContents(data.contents, "subject");
  const body = readContents(data.contents, "description");
  if (!subject.en && typeof data.subject === "string") subject.en = data.subject;
  if (!body.en && typeof data.description === "string") body.en = data.description;
  return {
    ...base(data),
    subject,
    body,
    files: readStoredFiles(data.attachments),
    sent: count(data.sentCount),
    skipped: count(data.skippedCount),
    failed: count(data.failedCount),
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* History filters                                                                                */
/* ---------------------------------------------------------------------------------------------- */

export type SendFilters = {
  search: string;
  audience: Audience | "";
  from: string;
  to: string;
  page: number;
  limit: number;
};

/* ---------------------------------------------------------------------------------------------- */
/* The forms                                                                                      */
/* ---------------------------------------------------------------------------------------------- */

export type SendErrors = Partial<Record<string, MessageKey>>;

export type NotificationValues = AudienceValue & { title: LangText; text: LangText };

export type EmailValues = AudienceValue & { subject: LangText; body: LangText };

function checkAudience(values: AudienceValue, errors: SendErrors, scope: AudienceScope) {
  if (!values.audience) errors.audience = "content.errors.audienceRequired";
  else if (scope === "company") {
    // A company names its staff roles, or the sites, site supervisors or employees (sendNotificationValidator).
    if (companyAudienceMissing(values)) errors.owner = "companyComms.audience.rolesRequired";
    else if (companyPeopleMissing(values)) errors.people = `companyComms.audience.peopleRequired.${values.audience}` as MessageKey;
  } else if (companyAudienceMissing(values)) errors.owner = "content.errors.companyAudience";
}

/** Fields: `audience`, `owner`, `title.<lang>`, `text.<lang>`. Every language is required. */
export function checkNotification(values: NotificationValues, scope: AudienceScope = "admin"): SendErrors {
  const errors: SendErrors = {};
  checkAudience(values, errors, scope);
  for (const lang of CONTENT_LANGS) {
    const title = values.title[lang].trim();
    if (!title) errors[`title.${lang}`] = "content.errors.titleRequired";
    else if (title.length < NOTIFICATION_TITLE.min) errors[`title.${lang}`] = "sends.errors.notificationTitleShort";
    else if (title.length > NOTIFICATION_TITLE.max) errors[`title.${lang}`] = "sends.errors.notificationTitleLong";
    const text = values.text[lang].trim();
    if (!text) errors[`text.${lang}`] = "sends.errors.messageRequired";
    else if (text.length < NOTIFICATION_TEXT.min) errors[`text.${lang}`] = "sends.errors.notificationTextShort";
    else if (text.length > NOTIFICATION_TEXT.max) errors[`text.${lang}`] = "sends.errors.notificationTextLong";
  }
  return errors;
}

/** Fields: `audience`, `owner`, `subject.<lang>`, `body.<lang>`. Every language is required. */
export function checkEmail(values: EmailValues, scope: AudienceScope = "admin"): SendErrors {
  const errors: SendErrors = {};
  checkAudience(values, errors, scope);
  for (const lang of CONTENT_LANGS) {
    const subject = values.subject[lang].trim();
    if (!subject) errors[`subject.${lang}`] = "sends.errors.subjectRequired";
    else if (subject.length < EMAIL_SUBJECT.min) errors[`subject.${lang}`] = "sends.errors.subjectShort";
    else if (subject.length > EMAIL_SUBJECT.max) errors[`subject.${lang}`] = "sends.errors.subjectLong";
    const html = values.body[lang];
    const length = plainLength(html);
    if (length === 0) errors[`body.${lang}`] = "sends.errors.messageRequired";
    else if (length < EMAIL_TEXT.min) errors[`body.${lang}`] = "sends.errors.emailTextShort";
    else if (length > EMAIL_TEXT.max) errors[`body.${lang}`] = "sends.errors.emailTextLong";
    else if (html.trim().length > EMAIL_TEXT.htmlMax) errors[`body.${lang}`] = "sends.errors.emailHtmlLong";
  }
  return errors;
}

/**
 * The audience part of both bodies. Admins never pick sites or employees (Fact 12); a company
 * names the sites (site management), site supervisors or employees it sends to (C6).
 */
function audienceBody(values: AudienceValue, scope: AudienceScope) {
  const audience = values.audience || "company";
  const company = audience === "company";
  const people = scope === "company" ? (values.people ?? []) : [];
  return {
    targetType: audience,
    targetOwner: company && scope === "admin" ? values.owner : false,
    roleIds: company ? values.roles : [],
    siteIds: audience === "site_management" || audience === "site_supervisor" ? people : ([] as string[]),
    guardIds: audience === "guard" ? people : ([] as string[]),
  };
}

/** POST /send-notification/send. */
export function buildNotificationBody(values: NotificationValues, scope: AudienceScope = "admin") {
  const contents = Object.fromEntries(
    CONTENT_LANGS.map((lang) => [lang, { title: values.title[lang].trim(), description: values.text[lang].trim() }]),
  );
  return { contents, ...audienceBody(values, scope) };
}

/** POST /send-email/send. `attachments` each need `path` and `fileName` (at most 255 characters). */
export function buildEmailBody(values: EmailValues, files: StoredFile[], scope: AudienceScope = "admin") {
  const contents = Object.fromEntries(
    CONTENT_LANGS.map((lang) => [lang, { subject: values.subject[lang].trim(), description: values.body[lang].trim() }]),
  );
  return {
    contents,
    ...audienceBody(values, scope),
    attachments: files.map((file) => ({
      path: file.key,
      fileName: file.name.slice(0, 255),
      mimeType: file.type || undefined,
      size: file.size || undefined,
      thumbnail: file.thumbnail || "",
    })),
  };
}

