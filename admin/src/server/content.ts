import "server-only";

import { cache } from "react";

import { escapeSearch, readMeta } from "@/lib/companies/list";
import { readRoleChoices, audienceUserType, type RoleChoice } from "@/lib/content/audience";
import { readCms } from "@/lib/content/cms";
import type { StoredFile } from "@/lib/content/files";
import { toIncidentType, type IncidentType } from "@/lib/content/incident-types";
import { CONTENT_LANGS, type LangText } from "@/lib/content/languages";
import {
  postKinds,
  postStatusQuery,
  rowsOf,
  toPost,
  toTemplates,
  type PolicyTemplate,
  type Post,
  type PostFilters,
  type PostKind,
} from "@/lib/content/posts";
import { toSentEmail, toSentNotification, type SendFilters, type SentEmail, type SentNotification } from "@/lib/content/sends";

import { pageApi } from "./api/client";
import type { Loaded, Paged } from "./companies";
import { cleanHtml } from "./sanitize";
import { getServerSettings } from "./settings";
import { imageUrl } from "./session/user";

/*
 * Reads for news, announcements, policies, sent notifications and emails, website pages and
 * incident types (Server Components). Every call matches the backend route, query and answer.
 * There are no "get one" endpoints: a details page finds its row by paging through the list.
 */

const FIND_LIMIT = 100;
const FIND_PAGES = 20;

/** Every language of a rich text, cleaned for showing (see sanitize.ts). */
export function cleanLangHtml(text: LangText): LangText {
  return Object.fromEntries(CONTENT_LANGS.map((lang) => [lang, cleanHtml(text[lang])])) as LangText;
}

/** A stored file with the full address to open it, and its preview for pictures. */
export type FileLink = StoredFile & { href: string | null; preview: string | null };

export function fileLinks(files: StoredFile[]): FileLink[] {
  let base = "";
  try {
    base = getServerSettings().imageBaseUrl;
  } catch {
    base = "";
  }
  return files.map((file) => ({
    ...file,
    href: base || /^https:\/\//i.test(file.key) ? imageUrl(base, file.key) : null,
    preview: file.thumbnail && (base || /^https:\/\//i.test(file.thumbnail)) ? imageUrl(base, file.thumbnail) : null,
  }));
}

/* ---------------------------------------------------------------------------------------------- */
/* News, announcements and policies                                                               */
/* ---------------------------------------------------------------------------------------------- */

/**
 * GET /news/get-news, /announcements/get-announcements, /policies/get-policies: newest first,
 * `search` (English title and text, a pattern on the server, so escaped here), `status` (1 shown,
 * 2 hidden) and `visibleTo` (the account type).
 */
export async function loadPostPage(kind: PostKind, filters: PostFilters, listType?: "created" | "assigned"): Promise<Paged<Post>> {
  const result = await pageApi<unknown>(postKinds[kind].list, {
    query: {
      // Company and Site panels (C6): what they sent (`created`) or what was sent to them (`assigned`).
      ...(listType ? { type: listType } : {}),
      page: filters.page,
      limit: filters.limit,
      search: filters.search ? escapeSearch(filters.search) : undefined,
      status: postStatusQuery(filters.status),
      visibleTo: filters.audience ? audienceUserType(filters.audience) : undefined,
    },
  });
  if (!result.ok) return result;
  const rows = rowsOf(result.data).map(toPost);
  return { ok: true, rows, meta: readMeta(result.meta, filters, rows.length) };
}

async function findInPages<T>(
  read: (page: number) => Promise<Paged<T>>,
  match: (row: T) => boolean,
): Promise<Loaded<T | null>> {
  for (let page = 1; page <= FIND_PAGES; page += 1) {
    const result = await read(page);
    if (!result.ok) return result;
    const found = result.rows.find(match);
    if (found) return { ok: true, value: found };
    if (result.rows.length < FIND_LIMIT || page * FIND_LIMIT >= result.meta.total) break;
  }
  return { ok: true, value: null };
}

export const findPost = cache(
  async (kind: PostKind, id: string, listType?: "created" | "assigned"): Promise<Loaded<Post | null>> =>
    findInPages(
      (page) => loadPostPage(kind, { search: "", audience: "", status: "", page, limit: FIND_LIMIT }, listType),
      (post) => post.id === id,
    ),
);

/** GET /role/role-templates: the default company roles (the old portal's role list for news). */
export const loadRoleTemplates = cache(async (): Promise<Loaded<RoleChoice[]>> => {
  const result = await pageApi<unknown>("/role/role-templates");
  if (!result.ok) return result;
  return { ok: true, value: readRoleChoices(result.data, "defaultName").filter((role) => role.active) };
});

/**
 * GET /policy-templates/get-policies, every page (the old portal read only the first 10). The
 * answer's meta is `{ page, perPage, total }`.
 */
export const loadPolicyTemplates = cache(async (): Promise<Loaded<PolicyTemplate[]>> => {
  const all: PolicyTemplate[] = [];
  for (let page = 1; page <= FIND_PAGES; page += 1) {
    const result = await pageApi<unknown>("/policy-templates/get-policies", { query: { page, limit: FIND_LIMIT } });
    if (!result.ok) return result;
    const rows = toTemplates(result.data);
    all.push(...rows);
    const total = Number((result.meta as Record<string, unknown> | undefined)?.total ?? 0);
    if (rows.length === 0 || rows.length < FIND_LIMIT || all.length >= total) break;
  }
  const seen = new Set<string>();
  return { ok: true, value: all.filter((entry) => !seen.has(entry.id) && Boolean(seen.add(entry.id))) };
});

/* ---------------------------------------------------------------------------------------------- */
/* Notifications and emails                                                                       */
/* ---------------------------------------------------------------------------------------------- */

/** GET /send-notification/roles: `[{ _id: code, roleName, roleCode }]`. */
export const loadSendRoles = cache(async (): Promise<Loaded<RoleChoice[]>> => {
  const result = await pageApi<unknown>("/send-notification/roles");
  if (!result.ok) return result;
  return { ok: true, value: readRoleChoices(result.data, "roleName") };
});

function sendQuery(filters: SendFilters) {
  return {
    page: filters.page,
    limit: filters.limit,
    search: filters.search ? escapeSearch(filters.search) : undefined,
    targetType: filters.audience || undefined,
    fromDate: filters.from || undefined,
    toDate: filters.to || undefined,
  };
}

/** GET /send-notification/list: the signed-in person's own sends, newest first. */
export async function loadSentNotifications(filters: SendFilters): Promise<Paged<SentNotification>> {
  const result = await pageApi<unknown>("/send-notification/list", { query: sendQuery(filters) });
  if (!result.ok) return result;
  const rows = rowsOf(result.data).map(toSentNotification);
  return { ok: true, rows, meta: readMeta(result.meta, filters, rows.length) };
}

/** GET /send-email/list: the signed-in person's own emails, newest first. */
export async function loadSentEmails(filters: SendFilters): Promise<Paged<SentEmail>> {
  const result = await pageApi<unknown>("/send-email/list", { query: sendQuery(filters) });
  if (!result.ok) return result;
  const rows = rowsOf(result.data).map(toSentEmail);
  return { ok: true, rows, meta: readMeta(result.meta, filters, rows.length) };
}

const everySend = (page: number): SendFilters => ({ search: "", audience: "", from: "", to: "", page, limit: FIND_LIMIT });

export const findSentNotification = cache(async (id: string) =>
  findInPages((page) => loadSentNotifications(everySend(page)), (row) => row.id === id),
);

export const findSentEmail = cache(async (id: string) =>
  findInPages((page) => loadSentEmails(everySend(page)), (row) => row.id === id),
);

/* ---------------------------------------------------------------------------------------------- */
/* Website pages                                                                                  */
/* ---------------------------------------------------------------------------------------------- */

/** GET /cms/get-cms?type= without `lang`: all four languages (or `{}` when never written). */
export const loadCms = cache(async (type: number): Promise<Loaded<LangText>> => {
  const result = await pageApi<unknown>("/cms/get-cms", { query: { type } });
  if (!result.ok) return result;
  return { ok: true, value: readCms(result.data) };
});

/* ---------------------------------------------------------------------------------------------- */
/* Incident types                                                                                 */
/* ---------------------------------------------------------------------------------------------- */

export type IncidentFilters = { search: string; status: "" | "active" | "off"; page: number; limit: number };

/** GET /incident-types: sorted by English name; search in all four languages; isActive 1 or 2. */
export async function loadIncidentTypes(filters: IncidentFilters): Promise<Paged<IncidentType>> {
  const result = await pageApi<unknown>("/incident-types", {
    query: {
      page: filters.page,
      limit: filters.limit,
      search: filters.search ? escapeSearch(filters.search) : undefined,
      isActive: filters.status === "active" ? 1 : filters.status === "off" ? 2 : undefined,
    },
  });
  if (!result.ok) return result;
  const rows = rowsOf(result.data).map(toIncidentType);
  return { ok: true, rows, meta: readMeta(result.meta, filters, rows.length) };
}
