"use server";

import { refresh } from "next/cache";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isObjectId, searchPattern } from "@/lib/team/list-params";
import { addSubAdminSchema, editSubAdminSchema, storedMobile, toSubAdminRows, type SubAdminRow } from "@/lib/team/sub-admins";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { fieldMessages, isRefused, sessionAllowedTo } from "../team-access";
import type { SessionData } from "../session/types";

/*
 * Sub admins (inventory §6.1). Each action checks the same rule as its button, checks the values
 * with the form's own schema, and protects the signed-in person's own account: nobody turns off,
 * deletes or changes the role of themselves here (they could lock themselves out).
 */

function formValues(input: unknown) {
  const values = record(input);
  return {
    name: text(values.name, 200),
    email: text(values.email, 200),
    dial: text(values.dial, 8),
    mobile: text(values.mobile, 40),
    roleId: text(values.roleId, 64),
    password: text(values.password, 100),
  };
}

/** The person as the server has them now (found by email, which is unique), or null. */
async function currentRow(
  id: string,
  email: string,
  session: SessionData,
  lang: string,
): Promise<ActionResult<SubAdminRow | null>> {
  const result = await actionApi<unknown>(
    "/role/get-sub-admin",
    { lang, query: { page: 1, limit: 50, search: email ? searchPattern(email.trim()) : undefined } },
    session,
  );
  if (!result.ok) return result;
  return ok(toSubAdminRows(result.data).find((row) => row.id === id) ?? null);
}

/** POST /role/add-sub-admin. */
export async function addSubAdmin(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo("subAdminAdd");
  if (isRefused(session)) return session;
  const checked = addSubAdminSchema.safeParse(formValues(input));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const values = checked.data;
  const mobile = storedMobile(values.dial, values.mobile);
  if (!mobile) return failFields({ mobile: t("subAdmins.errors.mobileLength") });

  const result = await actionApi(
    "/role/add-sub-admin",
    {
      method: "POST",
      lang,
      body: { roleId: values.roleId, email: values.email, password: values.password, name: values.name, mobile },
    },
    session,
  );
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("subAdmins.form.added", { name: values.name }));
}

/** PUT /role/update-sub-admin. The role is always sent: without one the server makes a new empty role. */
export async function updateSubAdmin(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo("subAdminEdit");
  if (isRefused(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return failWith(t("subAdmins.errors.notFound"));
  const raw = formValues(input);

  // Your own role stays as it is, whatever the browser sent.
  if (id === session.user.id) {
    const own = await currentRow(id, session.user.email, session, lang);
    if (!own.ok) return own;
    raw.roleId = own.data?.roleId || session.user.roleId || "";
  }

  const checked = editSubAdminSchema.safeParse(raw);
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const values = checked.data;
  const mobile = storedMobile(values.dial, values.mobile);
  if (!mobile) return failFields({ mobile: t("subAdmins.errors.mobileLength") });

  const result = await actionApi(
    "/role/update-sub-admin",
    { method: "PUT", lang, body: { id, roleId: values.roleId, email: values.email, name: values.name, mobile } },
    session,
  );
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("subAdmins.form.saved", { name: values.name }));
}

/**
 * PATCH /role/update-sub-admin-status flips the state, so the action first reads the state now:
 * a page opened earlier never turns an account on when the person meant to turn it off.
 */
export async function setSubAdminActive(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo("subAdminEdit");
  if (isRefused(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const active = values.active === true;
  if (!isObjectId(id)) return failWith(t("subAdmins.errors.notFound"));
  if (id === session.user.id) return failWith(t("subAdmins.errors.self"));

  const now = await currentRow(id, text(values.email, 200), session, lang);
  if (!now.ok) return now;
  if (!now.data) return failWith(t("subAdmins.errors.notFound"));
  const name = now.data.name;
  const done = t(active ? "subAdmins.details.turnedOn" : "subAdmins.details.turnedOff", { name });
  if (now.data.active === active) {
    refresh();
    return ok(null, done);
  }
  const result = await actionApi("/role/update-sub-admin-status", { method: "PATCH", lang, query: { id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, done);
}

/** DELETE /role/delete-sub-admin. The person is signed out and their chats are closed. */
export async function deleteSubAdmin(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo("subAdminDelete");
  if (isRefused(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const name = text(values.name, 200);
  if (!isObjectId(id)) return failWith(t("subAdmins.errors.notFound"));
  if (id === session.user.id) return failWith(t("subAdmins.errors.self"));

  const result = await actionApi("/role/delete-sub-admin", { method: "DELETE", lang, query: { id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("subAdmins.details.deleted", { name }));
}
