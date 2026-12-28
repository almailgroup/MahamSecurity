"use server";

import { refresh } from "next/cache";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import { graceSchema, groupSchema, toBaseline, toGraceRules, type GraceScope } from "@/lib/setup/grace";
import { readWorkforce, WORKFORCE_TYPE } from "@/lib/time/model";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { setupCall, setupSession } from "../setup-access";
import { fieldMessages } from "../team-access";

/*
 * Attendance grace and employee groups (inventory-company-people §7.6). Writes need
 * `grace_setting_update`. The server refuses a second rule for the same target (409), so the
 * action looks for the rule first and changes it instead.
 */

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const TARGET_FIELD: Record<Exclude<GraceScope, "COMPANY">, string> = { SITE: "siteManagmentId", GROUP: "guardGroupId", GUARD: "guardId" };

const readGrace = (input: Record<string, unknown>) => graceSchema.safeParse({ late: text(input.late, 10), early: text(input.early, 10) });

/**
 * Saves the grace of the company (scope COMPANY), a site, a group or a person: PUT /grace-config/:id
 * when the rule exists, else POST /grace-config.
 */
export async function saveGrace(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const values = record(input);
  const checked = readGrace(values);
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const session = await setupSession("graceEdit");
  if ("ok" in session) return session;
  const scopeText = text(values.scope, 10);
  const scope: GraceScope = scopeText === "SITE" || scopeText === "GROUP" || scopeText === "GUARD" ? scopeText : "COMPANY";
  const assigneeUserType = WORKFORCE_TYPE[readWorkforce(text(values.workforce, 20))];
  const targetId = text(values.targetId, 64);
  if (scope !== "COMPANY" && !OBJECT_ID.test(targetId)) return failWith(t("setup.grace.errors.notFound"));
  const grace = { lateCheckInTime: Number(checked.data.late), earlyCheckOutTime: Number(checked.data.early) };

  let existing = "";
  if (scope === "COMPANY") {
    const baseline = await actionApi<unknown>("/grace-config/baseline", { lang, query: { assigneeUserType } }, session);
    if (!baseline.ok) return fail(baseline.error);
    existing = toBaseline(baseline.data).configId;
  } else {
    const found = await actionApi<unknown>("/grace-config", { lang, query: { scopeType: scope, [TARGET_FIELD[scope]]: targetId, assigneeUserType, page: 1, limit: 10 } }, session);
    if (!found.ok) return fail(found.error);
    existing = toGraceRules(found.data).find((rule) => rule.scope === scope && rule.targetId === targetId)?.id ?? "";
  }
  const result = existing
    ? await setupCall("graceEdit", `/grace-config/${existing}`, { method: "PUT", body: grace }, session)
    : await setupCall("graceEdit", "/grace-config", {
        method: "POST",
        body: { scopeType: scope, ...grace, assigneeUserType, ...(scope === "COMPANY" ? {} : { [TARGET_FIELD[scope]]: targetId }) },
      }, session);
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || t("setup.grace.saved"));
}

/** DELETE /grace-config/:id: the site, group or person follows the next level again. */
export async function removeGrace(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("setup.grace.errors.notFound"));
  const result = await setupCall("graceEdit", `/grace-config/${id}`, { method: "DELETE" });
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || t("setup.grace.removed"));
}

/** POST /guard-groups or PUT /guard-groups/:id (name and description). The new group's id comes back. */
export async function saveGroup(input: unknown): Promise<ActionResult<{ id: string }>> {
  const { t } = await actionContext();
  const values = record(input);
  const checked = groupSchema.safeParse({ name: text(values.name, 200), description: text(values.description, 600) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const id = text(values.id, 64);
  const body = { name: checked.data.name, description: checked.data.description ?? "" };
  if (id) {
    if (!OBJECT_ID.test(id)) return failWith(t("setup.grace.errors.notFound"));
    const result = await setupCall("graceEdit", `/guard-groups/${id}`, { method: "PUT", body });
    if (!result.ok) return result;
    refresh();
    return ok({ id }, result.data.message || t("setup.grace.groups.saved"));
  }
  const assigneeUserType = WORKFORCE_TYPE[readWorkforce(text(values.workforce, 20))];
  const result = await setupCall<{ _id?: unknown }>("graceEdit", "/guard-groups", { method: "POST", body: { ...body, assigneeUserType } });
  if (!result.ok) return result;
  refresh();
  const created = typeof result.data.data?._id === "string" ? result.data.data._id : "";
  return ok({ id: created }, result.data.message || t("setup.grace.groups.added"));
}

/** DELETE /guard-groups/:id: the members follow their site's or the company's grace again. */
export async function deleteGroup(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("setup.grace.errors.notFound"));
  const result = await setupCall("graceEdit", `/guard-groups/${id}`, { method: "DELETE" });
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || t("setup.grace.groups.deleted"));
}

/** POST /guard-groups/:id/members `{ guardId }` (a person can be in one group only; the server says which). */
export async function addGroupMember(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const personId = text(values.personId, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("setup.grace.errors.notFound"));
  if (!OBJECT_ID.test(personId)) return failFields({ personId: t("setup.grace.groups.errors.person") });
  const result = await setupCall("graceEdit", `/guard-groups/${id}/members`, { method: "POST", body: { guardId: personId } });
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || t("setup.grace.groups.memberAdded"));
}

/** DELETE /guard-groups/:id/members/:guardId. */
export async function removeGroupMember(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const personId = text(values.personId, 64);
  if (!OBJECT_ID.test(id) || !OBJECT_ID.test(personId)) return failWith(t("setup.grace.errors.notFound"));
  const result = await setupCall("graceEdit", `/guard-groups/${id}/members/${personId}`, { method: "DELETE" });
  if (!result.ok) return result;
  refresh();
  return ok(null, result.data.message || t("setup.grace.groups.memberRemoved"));
}
