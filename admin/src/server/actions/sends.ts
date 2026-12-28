"use server";

import { refresh } from "next/cache";

import type { AccessRule } from "@/config/access";
import type { CommsKey } from "@/config/company-comms";
import { sendEmailAccess, sendNotificationAccess } from "@/config/content-access";
import type { MessageKey } from "@/i18n/types";
import { fail, ok, type ActionError, type ActionResult } from "@/lib/action-result";
import { isObjectId } from "@/lib/companies/list";
import { isAudience, type AudienceScope, type AudienceValue } from "@/lib/content/audience";
import { cleanFileName, fileType, MAX_FILES, STORED_KEY, THUMBNAIL_KEY, type StoredFile } from "@/lib/content/files";
import { cleanLangText } from "@/lib/content/languages";
import {
  buildEmailBody,
  buildNotificationBody,
  checkEmail,
  checkNotification,
  EMAIL_SUBJECT,
  EMAIL_TEXT,
  NOTIFICATION_TEXT,
  NOTIFICATION_TITLE,
} from "@/lib/content/sends";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { commsAllowed, isAdminType } from "../comms-access";
import { readSessionUncached } from "../session/store";
import type { SessionData } from "../session/types";

/*
 * Notifications to users and emails (inventory §3). Both go out at once; nothing is scheduled.
 * Emails are sent one by one inside the request, so that call may take minutes (the send-email
 * page allows the action to run that long).
 */

type Refusal = { ok: false; error: { kind: "signedOut" } | { kind: "permission" } };

/** Admin accounts by the Admin rule; company owner and staff (C6) by the Company panel key. */
async function sessionWith(rule: AccessRule, companyKey: CommsKey): Promise<SessionData | Refusal> {
  const session = await readSessionUncached();
  if (!session) return { ok: false, error: { kind: "signedOut" } };
  if (!commsAllowed(viewerOf(session), rule, companyKey)) return { ok: false, error: { kind: "permission" } };
  return session;
}

const scopeOf = (session: SessionData): AudienceScope => (isAdminType(session.user.userType) ? "admin" : "company");

const refused = (value: SessionData | Refusal): value is Refusal => "ok" in value;

/** Just under the 300 seconds the send-email page gives its actions. */
const EMAIL_TIMEOUT_MS = 295_000;

function readAudience(values: Record<string, unknown>, scope: AudienceScope): AudienceValue {
  const roles = Array.isArray(values.roles)
    ? values.roles.filter((code): code is string => typeof code === "string" && /^[A-Za-z_]{1,60}$/.test(code)).slice(0, 50)
    : [];
  // A company's chosen sites, site supervisors or employees (their ids); Admin never sends any.
  const people =
    scope === "company" && Array.isArray(values.people)
      ? [...new Set(values.people.filter((id): id is string => isObjectId(id)))].slice(0, 2000)
      : [];
  return {
    audience: isAudience(values.audience) ? values.audience : "",
    owner: scope === "admin" && values.owner === true,
    // "all" is the posts' word for every role; sends need the codes themselves.
    roles: roles.filter((code) => code !== "all"),
    ...(scope === "company" ? { people } : {}),
  };
}

function fieldFailure(problems: Partial<Record<string, MessageKey>>, t: (key: MessageKey) => string) {
  return failFields(Object.fromEntries(Object.entries(problems).map(([field, key]) => [field, t(key as MessageKey)])));
}

/**
 * The server's 422 paths (`contents.ar.title`, `targetOwner`, `roleIds`, `targetType`) as the form's
 * field names, so each message shows under its field.
 */
function formFields(error: ActionError, head: string, body: string): ActionError {
  if (error.kind !== "fields") return error;
  const fields: Record<string, string> = {};
  for (const [path, message] of Object.entries(error.fields)) {
    const parts = path.split(".");
    let field = path;
    if (parts[0] === "contents" && parts.length === 3) field = `${parts[2] === "description" ? body : head}.${parts[1]}`;
    else if (path === "targetOwner" || path === "roleIds") field = "owner";
    else if (path === "siteIds" || path === "guardIds") field = "people";
    else if (path === "targetType") field = "audience";
    if (!fields[field]) fields[field] = message;
  }
  return { kind: "fields", fields };
}

const count = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
};

/** POST /send-notification/send. Answers how many people got it. */
export async function sendNotification(input: unknown): Promise<ActionResult<{ sent: number }>> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(sendNotificationAccess.send, "sendNotificationSend");
  if (refused(session)) return session;
  const scope = scopeOf(session);
  const values = record(record(input).values);
  const form = {
    ...readAudience(values, scope),
    title: cleanLangText(values.title, NOTIFICATION_TITLE.max + 20),
    text: cleanLangText(values.text, NOTIFICATION_TEXT.max + 20),
  };
  const problems = checkNotification(form, scope);
  if (Object.keys(problems).length > 0) return fieldFailure(problems, t);

  const result = await actionApi<{ sentCount?: unknown }>(
    "/send-notification/send",
    { method: "POST", lang, body: buildNotificationBody(form, scope) },
    session,
  );
  if (!result.ok) return fail(formFields(result.error, "title", "text"));
  refresh();
  const sent = count(result.data?.sentCount);
  return ok({ sent }, t("sends.notification.sent", { count: sent }));
}

/** POST /send-notification/resend: the same notification again, as a new record. */
export async function resendNotification(input: unknown): Promise<ActionResult<{ sent: number }>> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(sendNotificationAccess.send, "sendNotificationSend");
  if (refused(session)) return session;
  const notificationId = text(record(input).id, 64);
  if (!isObjectId(notificationId)) return failWith(t("sends.notification.notFound"));
  const result = await actionApi<{ sentCount?: unknown }>(
    "/send-notification/resend",
    { method: "POST", lang, body: { notificationId } },
    session,
  );
  if (!result.ok) return fail(result.error);
  refresh();
  const sent = count(result.data?.sentCount);
  return ok({ sent }, t("sends.notification.sent", { count: sent }));
}

function readFiles(value: unknown): StoredFile[] | null {
  if (!Array.isArray(value)) return [];
  if (value.length > MAX_FILES) return null;
  const out: StoredFile[] = [];
  for (const entry of value) {
    const file = record(entry);
    const key = text(file.key, 300);
    if (!STORED_KEY.test(key)) return null;
    const thumbnail = text(file.thumbnail, 300);
    const name = cleanFileName(text(file.name, 300));
    out.push({
      key,
      name,
      type: fileType(name, text(file.type, 100)),
      size: Math.max(0, Math.floor(Number(file.size) || 0)),
      thumbnail: THUMBNAIL_KEY.test(thumbnail) ? thumbnail : "",
    });
  }
  return out;
}

/**
 * POST /send-email/send. The server sends one email after the other and answers when all are
 * done, with how many were sent, skipped (no address) and failed.
 */
export async function sendEmail(
  input: unknown,
): Promise<ActionResult<{ id: string; sent: number; skipped: number; failed: number }>> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(sendEmailAccess.send, "sendEmailSend");
  if (refused(session)) return session;
  const scope = scopeOf(session);
  const body = record(input);
  const values = record(body.values);
  const form = {
    ...readAudience(values, scope),
    subject: cleanLangText(values.subject, EMAIL_SUBJECT.max + 20),
    body: cleanLangText(values.body, EMAIL_TEXT.htmlMax + 1),
  };
  const problems = checkEmail(form, scope);
  if (Object.keys(problems).length > 0) return fieldFailure(problems, t);
  const files = readFiles(body.files);
  if (files === null) return failWith(t("content.files.tooMany", { max: MAX_FILES }));

  const result = await actionApi<{ sentCount?: unknown; skippedCount?: unknown; failedCount?: unknown; sendEmailId?: unknown }>(
    "/send-email/send",
    { method: "POST", lang, body: buildEmailBody(form, files, scope), timeoutMs: EMAIL_TIMEOUT_MS },
    session,
  );
  if (!result.ok) {
    // No answer in time: the server may still be sending. Say so instead of "try again".
    if (result.error.kind === "network" && result.status === null) return failWith(t("sends.errors.timeout"));
    return fail(formFields(result.error, "subject", "body"));
  }
  refresh();
  const sent = count(result.data?.sentCount);
  const id = typeof result.data?.sendEmailId === "string" ? result.data.sendEmailId : String(result.data?.sendEmailId ?? "");
  return ok(
    { id: isObjectId(id) ? id : "", sent, skipped: count(result.data?.skippedCount), failed: count(result.data?.failedCount) },
    t("sends.email.sent", { count: sent }),
  );
}
