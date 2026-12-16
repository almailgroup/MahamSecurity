"use server";

import { refresh } from "next/cache";

import { isOwner } from "@/config/access";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isObjectId } from "@/lib/team/list-params";
import { allPermissionIds, roleFormSchema, splitIds, toPermissionGroups, toRoleDetail, type RoleDetail } from "@/lib/team/roles";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import type { SessionData } from "../session/types";
import { fieldMessages, isRefused, sessionAllowedTo } from "../team-access";

/*
 * Roles (inventory §6.2). Same rules as the buttons; a sub admin never changes, turns off or
 * deletes their own role (the old panel hid those buttons too).
 */

const isOwnRole = (session: SessionData, roleId: string) =>
  !isOwner(viewerOf(session)) && Boolean(session.user.roleId) && session.user.roleId === roleId;

async function readRole(id: string, session: SessionData, lang: string): Promise<ActionResult<RoleDetail | null>> {
  const result = await actionApi<unknown>("/role/details", { lang, query: { id } }, session);
  if (!result.ok) return result;
  return ok(toRoleDetail(result.data));
}

function formValues(input: unknown) {
  const values = record(input);
  return { roleName: text(values.roleName, 300), permissionIds: text(values.permissionIds, 20_000) };
}

/** POST /role/add. */
export async function addRole(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo("roleAdd");
  if (isRefused(session)) return session;
  const checked = roleFormSchema.safeParse(formValues(input));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const roleName = checked.data.roleName;
  const permissionIds = [...new Set(splitIds(checked.data.permissionIds))];

  const result = await actionApi("/role/add", { method: "POST", lang, body: { roleName, permissionIds } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("roles.form.added", { name: roleName }));
}

/**
 * PUT /role/edit. The server only edits a role that is on. Permissions the catalogue no longer
 * shows (turned off by the platform) stay on the role, as they were.
 */
export async function updateRole(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo("roleEdit");
  if (isRefused(session)) return session;
  const roleId = text(record(input).roleId, 64);
  if (!isObjectId(roleId)) return failWith(t("roles.errors.notFound"));
  if (isOwnRole(session, roleId)) return failWith(t("roles.errors.ownRole"));
  const checked = roleFormSchema.safeParse(formValues(input));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));

  const [role, catalogue] = await Promise.all([
    readRole(roleId, session, lang),
    actionApi<unknown>("/permission/list", { lang, query: { isPermission: "true" } }, session),
  ]);
  if (!role.ok) return role;
  if (!role.data) return failWith(t("roles.errors.notFound"));
  if (!role.data.active) return failWith(t("roles.form.inactive"));
  if (!catalogue.ok) return fail(catalogue.error);
  const shown = new Set(allPermissionIds(toPermissionGroups(catalogue.data)));
  const chosen = splitIds(checked.data.permissionIds).filter((id) => shown.has(id));
  if (chosen.length === 0) return failFields({ permissionIds: t("roles.errors.permissionsRequired") });
  const kept = role.data.permissionIds.filter((id) => !shown.has(id));
  const permissionIds = [...new Set([...chosen, ...kept])];
  const roleName = checked.data.roleName;

  const result = await actionApi("/role/edit", { method: "PUT", lang, body: { roleId, roleName, permissionIds } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("roles.form.saved", { name: roleName }));
}

/**
 * PUT /role/update-status flips the state, so the state is read first. Turning a role off or on
 * signs out everyone who has it (the server does this both ways).
 */
export async function setRoleActive(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo("roleEdit");
  if (isRefused(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const active = values.active === true;
  if (!isObjectId(id)) return failWith(t("roles.errors.notFound"));
  if (isOwnRole(session, id)) return failWith(t("roles.errors.ownRole"));

  const role = await readRole(id, session, lang);
  if (!role.ok) return role;
  if (!role.data) return failWith(t("roles.errors.notFound"));
  const done = t(active ? "roles.toggle.turnedOn" : "roles.toggle.turnedOff", { name: role.data.name });
  if (role.data.active !== active) {
    const result = await actionApi("/role/update-status", { method: "PUT", lang, query: { id } }, session);
    if (!result.ok) return fail(result.error);
  }
  refresh();
  return ok(null, done);
}

/** DELETE /role/delete. The server refuses while anybody has the role. */
export async function deleteRole(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo("roleDelete");
  if (isRefused(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const name = text(values.name, 300);
  if (!isObjectId(id)) return failWith(t("roles.errors.notFound"));
  if (isOwnRole(session, id)) return failWith(t("roles.errors.ownRole"));

  const result = await actionApi("/role/delete", { method: "DELETE", lang, query: { id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("roles.delete.deleted", { name }));
}
