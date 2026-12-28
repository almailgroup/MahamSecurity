"use server";

import { refresh } from "next/cache";

import { peopleAccess } from "@/config/company-people";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isObjectId, searchPattern } from "@/lib/team/list-params";
import { roleFormSchema, splitIds, toRoleDetail } from "@/lib/team/roles";
import { addSubAdminSchema, editSubAdminSchema, storedMobile, toSubAdminRows, type SubAdminRow } from "@/lib/team/sub-admins";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { panelAllowedTo, refusedBy } from "../people";
import type { SessionData } from "../session/types";
import { fieldMessages } from "../team-access";

/*
 * Staff accounts (the old "Member list", userType 4) and company roles (inventory §6.1–6.3). The
 * endpoints are the Admin panel's (/role/*); the backend keeps each company to its own people and
 * roles. The server does not stop a staff member from changing their own account, so these
 * actions do: nobody changes their own role, turns their own account off or deletes it, or edits,
 * turns off or deletes the role they hold.
 */

function staffValues(input: unknown) {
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

/** The staff member as the server has them now (found by email, which is unique), or null. */
async function currentStaff(id: string, email: string, session: SessionData, lang: string): Promise<ActionResult<SubAdminRow | null>> {
  const result = await actionApi<unknown>(
    "/role/get-sub-admin",
    { lang, query: { page: 1, limit: 50, search: email ? searchPattern(email.trim()) : undefined } },
    session,
  );
  if (!result.ok) return fail(result.error);
  return ok(toSubAdminRows(result.data).find((row) => row.id === id) ?? null);
}

/** POST /role/add-sub-admin { roleId, email, password, name, mobile }. */
export async function addStaff(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.staffAdd);
  if (refusedBy(session)) return session;
  const checked = addSubAdminSchema.safeParse(staffValues(input));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const values = checked.data;
  const mobile = storedMobile(values.dial, values.mobile);
  if (!mobile) return failFields({ mobile: t("subAdmins.errors.mobileLength") });
  const result = await actionApi(
    "/role/add-sub-admin",
    { method: "POST", lang, body: { roleId: values.roleId, email: values.email, password: values.password, name: values.name, mobile } },
    session,
  );
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("companyPeople.staff.added", { name: values.name }));
}

/** PUT /role/update-sub-admin { id, roleId, email, name, mobile }: the role is always sent. */
export async function editStaff(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.staffEdit);
  if (refusedBy(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return failWith(t("companyPeople.errors.gone"));
  const raw = staffValues(input);
  // Your own role stays as it is, whatever the browser sent.
  if (id === session.user.id) {
    const own = await currentStaff(id, session.user.email, session, lang);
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
  return ok(null, t("companyPeople.staff.saved", { name: values.name }));
}

/** PATCH /role/update-sub-admin-status (flips): read first; never your own account. */
export async function setStaffActive(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.staffEdit);
  if (refusedBy(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const want = values.active === true;
  if (!isObjectId(id)) return failWith(t("companyPeople.errors.gone"));
  if (id === session.user.id) return failWith(t("companyPeople.errors.self"));
  const now = await currentStaff(id, text(values.email, 200), session, lang);
  if (!now.ok) return now;
  if (!now.data) return failWith(t("companyPeople.errors.gone"));
  const done = t(want ? "companyPeople.staff.turnedOn" : "companyPeople.staff.turnedOff", { name: now.data.name });
  if (now.data.active === want) return ok(null, done);
  const result = await actionApi("/role/update-sub-admin-status", { method: "PATCH", lang, query: { id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, done);
}

/** DELETE /role/delete-sub-admin?id= (never your own account). */
export async function deleteStaff(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.staffDelete);
  if (refusedBy(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return failWith(t("companyPeople.errors.gone"));
  if (id === session.user.id) return failWith(t("companyPeople.errors.self"));
  const result = await actionApi("/role/delete-sub-admin", { method: "DELETE", lang, query: { id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

/* ---------------------------------------------------------------------------------------------- */
/* Roles                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

const ownRole = (session: SessionData, roleId: string) => session.user.userType === 4 && session.user.roleId === roleId;

/** POST /role/add { roleName, permissionIds }. */
export async function addCompanyRole(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.roleAdd);
  if (refusedBy(session)) return session;
  const values = record(input);
  const checked = roleFormSchema.safeParse({ roleName: text(values.roleName, 200), permissionIds: text(values.permissionIds, 20_000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await actionApi(
    "/role/add",
    { method: "POST", lang, body: { roleName: checked.data.roleName, permissionIds: splitIds(checked.data.permissionIds) } },
    session,
  );
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

/** PUT /role/edit { roleId, roleName, permissionIds } (never the role you hold). */
export async function updateCompanyRole(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.roleEdit);
  if (refusedBy(session)) return session;
  const values = record(input);
  const roleId = text(values.roleId, 64);
  if (!isObjectId(roleId)) return failWith(t("companyPeople.errors.gone"));
  if (ownRole(session, roleId)) return failWith(t("companyPeople.roles.ownRole"));
  const checked = roleFormSchema.safeParse({ roleName: text(values.roleName, 200), permissionIds: text(values.permissionIds, 20_000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await actionApi(
    "/role/edit",
    { method: "PUT", lang, body: { roleId, roleName: checked.data.roleName, permissionIds: splitIds(checked.data.permissionIds) } },
    session,
  );
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

/** PUT /role/update-status?id= (flips; everyone with the role is signed out): read first. */
export async function setCompanyRoleActive(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.roleEdit);
  if (refusedBy(session)) return session;
  const values = record(input);
  const roleId = text(values.id, 64);
  const want = values.active === true;
  if (!isObjectId(roleId)) return failWith(t("companyPeople.errors.gone"));
  if (ownRole(session, roleId)) return failWith(t("companyPeople.roles.ownRole"));
  const detail = await actionApi<unknown>("/role/details", { lang, query: { id: roleId } }, session);
  if (!detail.ok) return fail(detail.error);
  const role = toRoleDetail(detail.data);
  if (!role) return failWith(t("companyPeople.errors.gone"));
  if (role.active === want) return ok(null, want ? t("companyPeople.status.alreadyOn") : t("companyPeople.status.alreadyOff"));
  const result = await actionApi("/role/update-status", { method: "PUT", lang, query: { id: roleId } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

/** DELETE /role/delete?id= (refused by the server while anyone has the role). */
export async function deleteCompanyRole(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.roleDelete);
  if (refusedBy(session)) return session;
  const roleId = text(record(input).id, 64);
  if (!isObjectId(roleId)) return failWith(t("companyPeople.errors.gone"));
  if (ownRole(session, roleId)) return failWith(t("companyPeople.roles.ownRole"));
  const result = await actionApi("/role/delete", { method: "DELETE", lang, query: { id: roleId } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}
