"use server";

import { refresh } from "next/cache";

import { canAccess, type AccessRule } from "@/config/access";
import { companyAccess } from "@/config/company-access";
import { localeSettings } from "@/i18n/config";
import type { MessageKey } from "@/i18n/types";
import type { Translator } from "@/i18n/translate";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { canRenew, safeZone, zonedMidnightIso } from "@/lib/companies/dates";
import { formatDay } from "@/lib/companies/format";
import { isObjectId } from "@/lib/companies/list";
import { rowsOf, toCompany, type Company } from "@/lib/companies/model";
import { companyAddSchema, companyEditSchema, companyRenewingEditSchema, renewSchema } from "@/lib/companies/schemas";
import { formatMobile } from "@/lib/phone";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { readSessionUncached } from "../session/store";
import type { SessionData } from "../session/types";

/*
 * Companies (inventory §4). Each action checks the same rule as its button, checks the values with
 * the form's own schema (the server's limits), and sends exactly the body the backend reads.
 */

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
const PHOTO_KEY = /^profile\/[\w.-]{1,200}$/;

type Refusal = { ok: false; error: { kind: "signedOut" } | { kind: "permission" } };

async function sessionWith(...rules: AccessRule[]): Promise<SessionData | Refusal> {
  const session = await readSessionUncached();
  if (!session) return { ok: false, error: { kind: "signedOut" } };
  const viewer = viewerOf(session);
  if (!rules.some((rule) => canAccess(viewer, rule))) return { ok: false, error: { kind: "permission" } };
  return session;
}

const refused = (value: SessionData | Refusal): value is Refusal => "ok" in value;

/** zod issues (messages are dictionary keys) → translated messages by field. */
function fieldMessages(issues: { path: PropertyKey[]; message: string }[], t: Translator["t"]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of issues) {
    const field = String(issue.path[0] ?? "");
    if (field && !fields[field]) fields[field] = t(issue.message as MessageKey);
  }
  return fields;
}

/** The company as the server has it now (there is no single-company endpoint: all, then by id). */
async function currentCompany(id: string, session: SessionData, lang: string): Promise<ActionResult<Company | null>> {
  const result = await actionApi<unknown>("/company/get-company", { lang }, session);
  if (!result.ok) return fail(result.error);
  return ok(
    rowsOf(result.data)
      .map(toCompany)
      .find((company) => company.id === id) ?? null,
  );
}

function formValues(input: unknown) {
  const values = record(input);
  const optional = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : undefined);
  return {
    cmpName: text(values.cmpName, 300),
    name: text(values.name, 300),
    email: text(values.email, 300),
    dial: text(values.dial, 8),
    mobile: text(values.mobile, 40),
    password: optional(values.password, 100),
    packageId: optional(values.packageId, 64),
    attendanceTimezone: optional(values.attendanceTimezone, 64),
    expiryDate: optional(values.expiryDate, 20),
  };
}

/**
 * The photo: a new upload key, `null` to remove it, or `undefined` to keep it. A new key gets its
 * thumbnail made first (a nicety: the photo is saved even when that fails).
 */
async function photoField(
  input: unknown,
  session: SessionData,
  lang: string,
): Promise<{ value: string | null | undefined; session: SessionData } | "bad"> {
  const photo = record(input).photo;
  if (photo === undefined) return { value: undefined, session };
  if (photo === null) return { value: null, session };
  const key = text(photo, 250);
  if (!PHOTO_KEY.test(key)) return "bad";
  const thumbnail = await actionApi(
    "/upload/generate-s3-thumbnail",
    { method: "POST", lang, body: { s3Key: key } },
    session,
  );
  return { value: key, session: thumbnail.session ?? session };
}

/** Step 1 of a new photo: a short-lived upload address for the browser (folder "profile", like the old portal). */
export async function getCompanyPhotoUploadUrl(
  input: unknown,
): Promise<ActionResult<{ url: string; fileKey: string }>> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(companyAccess.add, companyAccess.edit);
  if (refused(session)) return session;
  const values = record(input);
  const fileType = text(values.fileType, 50);
  const fileSize = Number(values.fileSize);
  const fileName = text(values.fileName, 200).replace(/[^\w.-]+/g, "_") || "company.jpg";
  if (!(PHOTO_TYPES as readonly string[]).includes(fileType)) return failWith(t("companies.form.photoWrongType"));
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > PHOTO_MAX_BYTES)
    return failWith(t("companies.form.photoTooBig"));

  const result = await actionApi<Array<{ url?: unknown; fileKey?: unknown }>>(
    "/upload/get-upload-signed-url",
    { method: "POST", lang, body: { files: [{ fileType, fileSize, fileName, folderName: "profile" }] } },
    session,
  );
  if (!result.ok) return fail(result.error);
  const first = Array.isArray(result.data) ? result.data[0] : undefined;
  if (typeof first?.url !== "string" || typeof first.fileKey !== "string" || !PHOTO_KEY.test(first.fileKey)) {
    return fail({ kind: "network" });
  }
  return ok({ url: first.url, fileKey: first.fileKey });
}

/** POST /company/create-company. */
export async function addCompany(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(companyAccess.add);
  if (refused(session)) return session;
  const checked = companyAddSchema.safeParse(formValues(record(input).values));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const values = checked.data;
  const photo = await photoField(input, session, lang);
  if (photo === "bad") return failWith(t("companies.form.photoFailed"));

  const zone = safeZone(values.attendanceTimezone);
  const body = {
    name: values.name,
    cmpName: values.cmpName,
    email: values.email,
    password: values.password,
    mobile: formatMobile(values.dial, values.mobile),
    packageId: values.packageId,
    expiryDate: zonedMidnightIso(values.expiryDate, zone),
    attendanceTimezone: values.attendanceTimezone,
    ...(photo.value ? { profileImage: photo.value } : {}),
  };
  const result = await actionApi("/company/create-company", { method: "POST", lang, body }, photo.session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message ?? t("companies.form.added"));
}

/**
 * PUT /company/update-company. The server changes the package only after the current one has
 * ended, so before that the current package and end date are sent back unchanged (the time zone
 * is fixed too). Sending something else would rewrite the revenue amount for nothing.
 */
export async function editCompany(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(companyAccess.edit);
  if (refused(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return failWith(t("companies.page.notFound"));
  const current = await currentCompany(id, session, lang);
  if (!current.ok) return current;
  const company = current.data;
  if (!company) return failWith(t("companies.page.notFound"));

  const zone = safeZone(company.timezone);
  const packageEditable = !company.package || canRenew(company.expiryDate);
  const raw = formValues(record(input).values);
  const checked = packageEditable ? companyRenewingEditSchema(zone).safeParse(raw) : companyEditSchema.safeParse(raw);
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const values: {
    name: string;
    cmpName: string;
    email: string;
    dial: string;
    mobile: string;
    packageId?: string;
    expiryDate?: string;
  } = checked.data;
  const photo = await photoField(input, session, lang);
  if (photo === "bad") return failWith(t("companies.form.photoFailed"));

  const body = {
    userId: company.id,
    name: values.name,
    cmpName: values.cmpName,
    email: values.email,
    mobile: formatMobile(values.dial, values.mobile),
    packageId: packageEditable ? values.packageId : company.package?.id,
    expiryDate: packageEditable && values.expiryDate ? zonedMidnightIso(values.expiryDate, zone) : company.expiryDate,
    ...(company.timezone ? { attendanceTimezone: company.timezone } : {}),
    ...(photo.value !== undefined ? { profileImage: photo.value } : {}),
  };
  const result = await actionApi("/company/update-company", { method: "PUT", lang, body }, photo.session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message ?? t("companies.form.saved"));
}

/** Renew package: the same update with every current value and only a new package and end date. */
export async function renewCompanyPackage(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(companyAccess.edit);
  if (refused(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  if (!isObjectId(id)) return failWith(t("companies.page.notFound"));
  const current = await currentCompany(id, session, lang);
  if (!current.ok) return current;
  const company = current.data;
  if (!company) return failWith(t("companies.page.notFound"));
  const zone = safeZone(company.timezone);
  if (company.package && !canRenew(company.expiryDate)) {
    return failWith(
      t("companies.renew.notYet", { date: formatDay(company.expiryDate, localeSettings[lang].intl, zone) }),
    );
  }
  const checked = renewSchema(zone).safeParse({
    packageId: text(values.packageId, 64),
    expiryDate: text(values.expiryDate, 20),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));

  const body = {
    userId: company.id,
    name: company.ownerName,
    cmpName: company.companyName,
    email: company.email,
    mobile: company.mobile,
    packageId: checked.data.packageId,
    expiryDate: zonedMidnightIso(checked.data.expiryDate, zone),
    ...(company.timezone ? { attendanceTimezone: company.timezone } : {}),
  };
  const result = await actionApi("/company/update-company", { method: "PUT", lang, body }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message ?? t("companies.form.saved"));
}

/**
 * PATCH /company/update-status flips the state, so the state is read first: a page opened earlier
 * never turns a company on when the person meant to turn it off. Success is only said after the
 * server said so (the old portal showed success even after a failure).
 */
export async function setCompanyActive(input: unknown): Promise<ActionResult<{ changed: boolean }>> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(companyAccess.edit);
  if (refused(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const active = values.active === true;
  if (!isObjectId(id)) return failWith(t("companies.page.notFound"));
  const current = await currentCompany(id, session, lang);
  if (!current.ok) return current;
  if (!current.data) return failWith(t("companies.page.notFound"));
  if (current.data.active === active) {
    refresh();
    const key = active ? "companies.statusAlready.active" : "companies.statusAlready.off";
    return ok({ changed: false }, t(key, { name: current.data.companyName }));
  }
  const result = await actionApi("/company/update-status", { method: "PATCH", lang, query: { userId: id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok({ changed: true }, result.message);
}

/** DELETE /company/delete-company: the company and everyone under it lose access. */
export async function deleteCompany(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionWith(companyAccess.remove);
  if (refused(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return failWith(t("companies.page.notFound"));
  const result = await actionApi("/company/delete-company", { method: "DELETE", lang, query: { userId: id } }, session);
  if (!result.ok) return fail(result.error);
  return ok(null, result.message);
}
