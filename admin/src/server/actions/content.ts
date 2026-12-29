"use server";

import { refresh } from "next/cache";

import { canAccess, type AccessRule, type Viewer } from "@/config/access";
import type { CommsKey } from "@/config/company-comms";
import { announcementAccess, newsAccess, policyAccess, sendEmailAccess } from "@/config/content-access";
import type { MessageKey } from "@/i18n/types";
import type { Translator } from "@/i18n/translate";
import { fail, ok, type ActionError, type ActionResult } from "@/lib/action-result";
import { isObjectId } from "@/lib/companies/list";
import { policyRights, templateRefusal, type PolicyRights } from "@/lib/company-policies/policies";
import { ALL_ROLES, isAudience } from "@/lib/content/audience";
import {
  checkNewFiles,
  cleanFileName,
  fileType,
  FILE_FOLDER,
  isImageType,
  MAX_FILES,
  STORED_KEY,
  THUMBNAIL_KEY,
  type StoredFile,
} from "@/lib/content/files";
import { cleanLangText } from "@/lib/content/languages";
import { buildPostBody, checkPost, DESCRIPTION_HTML_MAX, isPostKind, postKinds, TITLE_MAX, type PostKind } from "@/lib/content/posts";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { commsAllowed, isAdminType } from "../comms-access";
import { cleanHtml } from "../sanitize";
import { readSessionUncached } from "../session/store";
import type { SessionData } from "../session/types";

/*
 * News, announcements and policies (inventory §1, §2, §5): save (add or edit), delete, show or
 * hide, attachments (upload address and thumbnail) and the preview. Every action checks the same
 * rule as the button before calling the backend.
 */

type Refusal = { ok: false; error: { kind: "signedOut" } | { kind: "permission" } };

/**
 * Admin accounts by the Admin rule; company owner and staff by the Company panel keys (C6), or for
 * policies by `companyCheck` (C8b, the same rights as the policy pages and buttons).
 */
async function sessionWith(rule: AccessRule, companyKeys: CommsKey[] | null = null, companyCheck?: (viewer: Viewer) => boolean): Promise<SessionData | Refusal> {
  const session = await readSessionUncached();
  if (!session) return { ok: false, error: { kind: "signedOut" } };
  const viewer = viewerOf(session);
  const allowed = isAdminType(viewer.userType)
    ? canAccess(viewer, rule)
    : viewer.userType !== 6 && (companyCheck ? companyCheck(viewer) : Boolean(companyKeys?.some((key) => commsAllowed(viewer, null, key))));
  if (!allowed) return { ok: false, error: { kind: "permission" } };
  return session;
}

/** The Company panel keys of each action (policies use `policyCheck` below). */
const companyKeys: Record<PostKind, Record<"add" | "edit" | "remove" | "status", CommsKey[] | null>> = {
  news: { add: ["newsAdd"], edit: ["newsEdit"], remove: ["newsDelete"], status: ["newsStatus"] },
  announcements: { add: ["announcementAdd"], edit: ["announcementEdit"], remove: ["announcementDelete"], status: ["announcementStatus"] },
  policies: { add: null, edit: null, remove: null, status: null },
};

const refused = (value: SessionData | Refusal): value is Refusal => "ok" in value;

/** Company policies (C8b): the Company panel's rights (news and announcements keep their C6 keys). */
const policyCheck = (kind: PostKind, right: keyof Omit<PolicyRights, "manage" | "list">) =>
  kind === "policies" ? (viewer: Viewer) => policyRights(viewer, "company")[right] : undefined;

/** A role code a company may send: a template code, or the name of a role it made (letters, marks, digits and spaces, as the role validator allows). */
const ROLE_CODE = { admin: /^[A-Za-z_]{1,60}$/, company: /^[\p{L}\p{M}\p{N}_ ]{1,100}$/u } as const;

/** The server refuses a template used twice with English sentences (company policies, C8b). */
function templateFailure(error: ActionError, t: Translator["t"]): ActionResult | null {
  if (error.kind !== "message") return null;
  const refusal = templateRefusal(error.message);
  if (!refusal) return null;
  return failWith(refusal.key === "templateUsedRoles" ? t("companyPolicies.errors.templateUsedRoles", { roles: refusal.roles }) : t(`companyPolicies.errors.${refusal.key}`));
}

const access = { news: newsAccess, announcements: announcementAccess, policies: policyAccess } as const;

/** The policy routes answer with untranslated keys ("policy.Policy_activated"); success texts are ours, raw-key errors become a plain message. */
const RAW_KEY = /^[a-z_]+\.[A-Za-z_]+$/;

function failure(result: { error: ActionError }, t: (key: MessageKey) => string) {
  const error = result.error;
  if (error.kind === "message" && RAW_KEY.test(error.message)) return failWith(t("errors.network"));
  if (error.kind === "fields") {
    // The validators check the first filled-in language under `title` and `description`.
    const names: Record<string, string> = {
      title: "title.en",
      description: "description.en",
      targetOwner: "owner",
      roleCodes: "owner",
      targetType: "audience",
    };
    const fields: Record<string, string> = {};
    for (const [path, message] of Object.entries(error.fields)) fields[names[path] ?? path] ??= message;
    return fail({ kind: "fields", fields });
  }
  return fail(error);
}

const kindOf = (input: unknown): PostKind | null => {
  const kind = record(input).kind;
  return isPostKind(kind) ? kind : null;
};

function readFiles(value: unknown): StoredFile[] | null {
  if (!Array.isArray(value)) return [];
  if (value.length > MAX_FILES) return null;
  const out: StoredFile[] = [];
  for (const entry of value) {
    const file = record(entry);
    const key = text(file.key, 300);
    // Files the item already had keep the key the server gave them; new ones must be our uploads.
    if (!key || /[\s<>"']/.test(key)) return null;
    const thumbnail = text(file.thumbnail, 300);
    out.push({
      key,
      name: cleanFileName(text(file.name, 300)),
      type: fileType(text(file.name, 300), text(file.type, 100)),
      size: Math.max(0, Math.floor(Number(file.size) || 0)),
      thumbnail: thumbnail && !/[\s<>"']/.test(thumbnail) ? thumbnail : "",
    });
  }
  return out;
}

/** POST <kind>/add-update-…: add (no id) or edit (with id). */
export async function savePost(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const kind = kindOf(input);
  if (!kind) return fail({ kind: "network" });
  const body = record(input);
  const id = text(body.id, 64);
  const editing = Boolean(id);
  const session = await sessionWith(editing ? access[kind].edit : access[kind].add, companyKeys[kind][editing ? "edit" : "add"], policyCheck(kind, editing ? "edit" : "add"));
  if (refused(session)) return session;
  if (editing && !isObjectId(id)) return failWith(t(`content.kinds.${kind}.notFound`));
  // A company sends to its own staff roles; the owners box is for Admin only.
  const scope = isAdminType(session.user.userType) ? "admin" : "company";

  const values = record(body.values);
  const audience = isAudience(values.audience) ? values.audience : "";
  const roles = Array.isArray(values.roles)
    ? values.roles.filter((code): code is string => typeof code === "string" && ROLE_CODE[scope].test(code)).slice(0, 50)
    : [];
  const form = {
    audience,
    owner: scope === "admin" && values.owner === true,
    roles: roles.includes(ALL_ROLES) ? [ALL_ROLES] : roles,
    title: cleanLangText(values.title, TITLE_MAX + 50),
    description: cleanLangText(values.description, DESCRIPTION_HTML_MAX + 1),
  } as const;
  const problems = checkPost(kind, { ...form, audience }, scope);
  if (Object.keys(problems).length > 0) {
    return failFields(Object.fromEntries(Object.entries(problems).map(([field, key]) => [field, t(key as MessageKey)])));
  }

  const files = postKinds[kind].attachments ? readFiles(body.files) : [];
  if (files === null) return failWith(t("content.files.tooMany", { max: MAX_FILES }));
  const template = text(body.template, 64);
  const payload = buildPostBody(kind, { ...form, audience }, {
    id: editing ? id : undefined,
    files,
    template: !editing && isObjectId(template) ? template : undefined,
  });

  const result = await actionApi(postKinds[kind].save, { method: "POST", lang, body: payload }, session);
  if (!result.ok) return (scope === "company" && kind === "policies" ? templateFailure(result.error, t) : null) ?? failure(result, t);
  refresh();
  return ok(null, t(editing ? `content.kinds.${kind}.updated` : `content.kinds.${kind}.added`));
}

/** DELETE <kind>/delete-…?<idParam>=. */
export async function deletePost(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const kind = kindOf(input);
  if (!kind) return fail({ kind: "network" });
  const session = await sessionWith(access[kind].remove, companyKeys[kind].remove, policyCheck(kind, "remove"));
  if (refused(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return failWith(t(`content.kinds.${kind}.notFound`));
  const config = postKinds[kind];
  const result = await actionApi(config.remove, { method: "DELETE", lang, query: { [config.idParam]: id } }, session);
  if (!result.ok) return failure(result, t);
  refresh();
  return ok(null, t(`content.kinds.${kind}.deleted`));
}

/** PATCH <kind>/…-status?<idParam>=: the server flips shown (1) and hidden (2). */
export async function togglePost(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const kind = kindOf(input);
  if (!kind) return fail({ kind: "network" });
  const session = await sessionWith(access[kind].status, companyKeys[kind].status, policyCheck(kind, "status"));
  if (refused(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return failWith(t(`content.kinds.${kind}.notFound`));
  const showing = record(input).showing === true;
  const config = postKinds[kind];
  const result = await actionApi(config.status, { method: "PATCH", lang, query: { [config.idParam]: id } }, session);
  if (!result.ok) return failure(result, t);
  refresh();
  return ok(null, t(showing ? `content.kinds.${kind}.hidden` : `content.kinds.${kind}.shown`));
}

/* ---------------------------------------------------------------------------------------------- */
/* Attachments                                                                                    */
/* ---------------------------------------------------------------------------------------------- */

function readKeys(rule: AccessRule): string[] {
  return rule.kind === "all" || rule.kind === "any" ? [...rule.permissions] : [];
}

/** Who may upload: whoever may add or edit that kind (when it has attachments), or send emails. */
function uploadRule(area: PostKind | "email"): AccessRule | null {
  if (area === "email") return sendEmailAccess.send;
  if (!postKinds[area].attachments) return null;
  // add and edit both need the list key; then either the add or the edit key.
  const list = readKeys(access[area].list);
  const either = [...readKeys(access[area].add), ...readKeys(access[area].edit)].filter((key) => !list.includes(key));
  return { kind: "any", permissions: either };
}

/**
 * Step 1 of an attachment: an upload address for the browser (60 seconds) and the storage key.
 * Allowed for whoever may add or edit that kind, or send emails.
 */
export async function attachmentAddress(input: unknown): Promise<ActionResult<{ url: string; key: string }>> {
  const { lang, t } = await actionContext();
  const body = record(input);
  const area = body.area === "email" ? "email" : kindOf(body);
  if (!area) return fail({ kind: "network" });
  const rule = uploadRule(area);
  if (!rule) return fail({ kind: "permission" });
  const uploadKeys: CommsKey[] | null = area === "email" ? ["sendEmailSend"] : [...(companyKeys[area].add ?? []), ...(companyKeys[area].edit ?? [])];
  const session = await sessionWith(rule, uploadKeys);
  if (refused(session)) return session;
  if (area !== "email" && isAdminType(session.user.userType) && !canAccess(viewerOf(session), access[area].list)) return fail({ kind: "permission" });

  const fileName = cleanFileName(text(body.name, 300));
  const type = fileType(fileName, text(body.type, 100));
  const size = Number(body.size);
  const problem = checkNewFiles(0, [{ name: fileName, type, size }]);
  if (problem) return failWith(t(`content.files.${problem}`, { max: MAX_FILES }));
  const extension = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/pdf": "pdf" }[type];
  const named = /\.[a-z0-9]{1,5}$/i.test(fileName) && fileType(fileName, "") === type ? fileName : `file.${extension}`;

  const result = await actionApi<Array<{ url?: unknown; fileKey?: unknown }>>(
    "/upload/get-upload-signed-url",
    { method: "POST", lang, body: { files: [{ fileType: type, fileSize: size, fileName: named, folderName: FILE_FOLDER }] } },
    session,
  );
  if (!result.ok) return failure(result, t);
  const first = Array.isArray(result.data) ? result.data[0] : undefined;
  if (typeof first?.url !== "string" || typeof first.fileKey !== "string" || !STORED_KEY.test(first.fileKey)) {
    return fail({ kind: "network" });
  }
  return ok({ url: first.url, key: first.fileKey });
}

/** Step 2 for pictures: the backend makes `document/thumbnail/<name>.webp`. A failure is fine. */
export async function attachmentThumbnail(input: unknown): Promise<ActionResult<{ thumbnail: string }>> {
  const { lang } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const key = text(record(input).key, 300);
  const type = text(record(input).type, 100);
  if (!STORED_KEY.test(key) || !isImageType(type)) return ok({ thumbnail: "" });
  const result = await actionApi<{ thumbnailKey?: unknown }>(
    "/upload/generate-s3-thumbnail",
    { method: "POST", lang, body: { s3Key: key } },
    session,
  );
  const thumbnail = result.ok && typeof result.data?.thumbnailKey === "string" ? result.data.thumbnailKey : "";
  return ok({ thumbnail: THUMBNAIL_KEY.test(thumbnail) ? thumbnail : "" });
}

/* ---------------------------------------------------------------------------------------------- */
/* Preview                                                                                        */
/* ---------------------------------------------------------------------------------------------- */

/** The editor's HTML cleaned exactly like the pages that show it, for the preview. */
export async function previewHtml(input: unknown): Promise<ActionResult<{ html: string }>> {
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  return ok({ html: cleanHtml(text(record(input).html, DESCRIPTION_HTML_MAX)) });
}
