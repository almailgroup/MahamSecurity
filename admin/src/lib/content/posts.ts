/**
 * News, announcements and policies (inventory §1, §2, §5): the same shape on the server — a title
 * and a rich-text description in four languages, who sees it, an on/off status and attachments —
 * with their own endpoints and rules. Pure helpers: reading the server's rows, checking the form
 * against the server's limits, and building the body the server reads.
 */
import type { MessageKey } from "@/i18n/types";

import {
  ALL_ROLES,
  audienceFromUserType,
  audienceUserType,
  companyAudienceMissing,
  type Audience,
  type AudienceScope,
  type AudienceValue,
} from "./audience";
import { readStoredFiles, type StoredFile } from "./files";
import { hasImage, plainLength } from "./html";
import { CONTENT_LANGS, readLangText, type ContentLang, type LangText } from "./languages";

export const POST_KINDS = ["news", "announcements", "policies"] as const;
export type PostKind = (typeof POST_KINDS)[number];

export type PostKindConfig = {
  /** Page path (without language). */
  path: `/${string}`;
  list: string;
  save: string;
  remove: string;
  status: string;
  /** Query name of the id for delete and status. */
  idParam: string;
  /** Languages the server insists on (controller checks). News needs English only. */
  required: readonly ContentLang[];
  /** The old portal lets people attach files (policies: the upload was switched off). */
  attachments: boolean;
  /** Policies can point at a policy template. */
  template: boolean;
  /** What saving a new one does beyond showing it in the apps (for the review step). */
  push: boolean;
};

export const postKinds: Record<PostKind, PostKindConfig> = {
  news: {
    path: "/news",
    list: "/news/get-news",
    save: "/news/add-update-news",
    remove: "/news/delete-news",
    status: "/news/news-status",
    idParam: "newsId",
    required: ["en"],
    attachments: true,
    template: false,
    push: false,
  },
  announcements: {
    path: "/announcements",
    list: "/announcements/get-announcements",
    save: "/announcements/add-update-announcement",
    remove: "/announcements/delete-announcement",
    status: "/announcements/announcement-status",
    idParam: "announcementId",
    required: CONTENT_LANGS,
    attachments: true,
    template: false,
    push: true,
  },
  policies: {
    path: "/policies",
    list: "/policies/get-policies",
    save: "/policies/add-update-policy",
    remove: "/policies/delete-policy",
    status: "/policies/policy-status",
    idParam: "policyId",
    required: CONTENT_LANGS,
    attachments: false,
    template: true,
    push: false,
  },
};

export function isPostKind(value: unknown): value is PostKind {
  return typeof value === "string" && (POST_KINDS as readonly string[]).includes(value);
}

/* ---------------------------------------------------------------------------------------------- */
/* Limits (the server's validators: newsValidator, announcementValidator, policyValidator)         */
/* ---------------------------------------------------------------------------------------------- */

export const TITLE_MIN = 2;
export const TITLE_MAX = 255;
export const DESCRIPTION_MIN = 2;
/** No limit on the server; this only stops a pasted book from being sent. */
export const DESCRIPTION_HTML_MAX = 200_000;

/* ---------------------------------------------------------------------------------------------- */
/* Rows                                                                                           */
/* ---------------------------------------------------------------------------------------------- */

export type PolicyTemplate = { id: string; code: string; title: LangText };

export type Post = {
  id: string;
  title: LangText;
  description: LangText;
  audience: Audience | null;
  owner: boolean;
  /** As the list gives them: role names (or codes it could not name, or "all"). */
  roles: string[];
  /** The role ids the server matched the codes to (a company's own roles for its items, C8b). */
  roleIds: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  files: StoredFile[];
  template: { id: string; title: LangText } | null;
};

const textOf = (value: unknown) => (typeof value === "string" ? value : "");

export function toPost(row: unknown): Post {
  const record = (typeof row === "object" && row !== null ? row : {}) as Record<string, unknown>;
  const creator = (typeof record.createdBy === "object" && record.createdBy !== null ? record.createdBy : {}) as Record<
    string,
    unknown
  >;
  const template =
    typeof record.policyTemplate === "object" && record.policyTemplate !== null
      ? (record.policyTemplate as Record<string, unknown>)
      : null;
  return {
    id: textOf(record._id),
    title: readLangText(record.title),
    description: readLangText(record.description),
    audience: audienceFromUserType(record.targetType),
    owner: record.targetOwner === true,
    roles: Array.isArray(record.roleCodes) ? record.roleCodes.filter((code): code is string => typeof code === "string") : [],
    roleIds: Array.isArray(record.roleIds) ? record.roleIds.map((id) => textOf(typeof id === "object" && id !== null ? (id as Record<string, unknown>)._id : id)).filter(Boolean) : [],
    active: Number(record.status ?? 1) === 1,
    createdAt: textOf(record.createdAt),
    updatedAt: textOf(record.updatedAt),
    createdBy: textOf(creator.name),
    files: readStoredFiles(record.document ?? record.documents),
    template: template ? { id: textOf(template._id), title: readLangText(template.title) } : null,
  };
}

export function rowsOf(data: unknown): unknown[] {
  return Array.isArray(data) ? data : [];
}

/** GET /policy-templates/get-policies rows. */
export function toTemplates(data: unknown): PolicyTemplate[] {
  return rowsOf(data)
    .map((row) => {
      const record = (typeof row === "object" && row !== null ? row : {}) as Record<string, unknown>;
      return { id: textOf(record._id), code: textOf(record.policyCode), title: readLangText(record.title) };
    })
    .filter((entry) => entry.id);
}

/* ---------------------------------------------------------------------------------------------- */
/* List filters                                                                                   */
/* ---------------------------------------------------------------------------------------------- */

export type PostStatusFilter = "" | "on" | "off";

export type PostFilters = {
  search: string;
  audience: Audience | "";
  status: PostStatusFilter;
  page: number;
  limit: number;
};

/** `status` for the server: 1 shown, 2 hidden ("all" when empty). */
export function postStatusQuery(status: PostStatusFilter): 1 | 2 | undefined {
  return status === "on" ? 1 : status === "off" ? 2 : undefined;
}

export function readPostStatus(value: string): PostStatusFilter {
  return value === "on" || value === "off" ? value : "";
}

/* ---------------------------------------------------------------------------------------------- */
/* The form                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

export type PostValues = AudienceValue & {
  title: LangText;
  description: LangText;
};

export type PostErrors = Partial<Record<string, MessageKey>>;

/** Field names: `audience`, `owner`, `title.<lang>`, `description.<lang>`. */
export function checkPost(kind: PostKind, values: PostValues, scope: AudienceScope = "admin"): PostErrors {
  const errors: PostErrors = {};
  const required = postKinds[kind].required;
  if (!values.audience) errors.audience = "content.errors.audienceRequired";
  else if (companyAudienceMissing(values)) errors.owner = scope === "company" ? "companyComms.audience.rolesRequired" : "content.errors.companyAudience";

  for (const lang of CONTENT_LANGS) {
    const title = values.title[lang].trim();
    const html = values.description[lang];
    const length = plainLength(html);
    // An optional language is all or nothing: a title without text (or text without a title) is half a translation.
    const must = required.includes(lang) || Boolean(title) || length > 0 || hasImage(html);
    if (!title) {
      if (must) errors[`title.${lang}`] = "content.errors.titleRequired";
    } else if (title.length < TITLE_MIN) {
      errors[`title.${lang}`] = "content.errors.titleShort";
    } else if (title.length > TITLE_MAX) {
      errors[`title.${lang}`] = "content.errors.titleLong";
    }
    if (length === 0 && !hasImage(html)) {
      if (must) errors[`description.${lang}`] = "content.errors.descriptionRequired";
    } else if (length < DESCRIPTION_MIN && !hasImage(html)) {
      errors[`description.${lang}`] = "content.errors.descriptionShort";
    } else if (html.length > DESCRIPTION_HTML_MAX) {
      errors[`description.${lang}`] = "content.errors.descriptionHuge";
    }
  }
  return errors;
}

/** The languages the person filled in (title or text), in the content order. */
export function filledLangs(values: { title: LangText; description: LangText }): ContentLang[] {
  return CONTENT_LANGS.filter((lang) => values.title[lang].trim() || plainLength(values.description[lang]) > 0);
}

/** What one attachment looks like in the save body (the backend reads `path`; policies read `fileUrl`). */
export function documentBody(file: StoredFile) {
  return {
    name: file.name,
    type: file.type,
    path: file.key,
    fileUrl: file.key,
    url: file.key,
    size: String(file.size),
    thumbnail: file.thumbnail,
  };
}

/**
 * POST <kind>/add-update-…: `title` and `description` in the four languages, `targetType`, and for
 * companies `targetOwner` and `roleCodes` (`["all"]` for every role). `document` is sent when the
 * kind has attachments (an empty list removes them all); policies keep theirs and get the
 * template only when a new one is made from a template.
 */
export function buildPostBody(
  kind: PostKind,
  values: PostValues,
  options: { id?: string; files?: StoredFile[]; template?: string } = {},
) {
  const config = postKinds[kind];
  const audience = values.audience || "company";
  const company = audience === "company";
  const roles = values.roles.includes(ALL_ROLES) ? [ALL_ROLES] : values.roles;
  const trimmed = (text: LangText) =>
    Object.fromEntries(CONTENT_LANGS.map((lang) => [lang, text[lang].trim()])) as LangText;
  const description = Object.fromEntries(
    CONTENT_LANGS.map((lang) => [lang, plainLength(values.description[lang]) > 0 || hasImage(values.description[lang]) ? values.description[lang].trim() : ""]),
  ) as LangText;
  return {
    ...(options.id ? { _id: options.id } : {}),
    title: trimmed(values.title),
    description,
    targetType: audienceUserType(audience),
    targetOwner: company ? values.owner : false,
    roleCodes: company ? roles : [],
    ...(config.attachments ? { document: (options.files ?? []).map(documentBody) } : {}),
    ...(config.template && !options.id && options.template ? { policyTemplate: options.template } : {}),
  };
}
