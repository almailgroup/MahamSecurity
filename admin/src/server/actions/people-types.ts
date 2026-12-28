"use server";

import { refresh } from "next/cache";

import { peopleAccess } from "@/config/company-people";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isObjectId } from "@/lib/companies/list";
import { employeeTypeSchema } from "@/lib/people/employee-types";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { panelAllowedTo, refusedBy } from "../people";
import { currentActive } from "../people-helpers";
import { fieldMessages } from "../team-access";

/* Employee types (inventory §4.6). */

/** POST /gaurd/add-guard-type { title }, or PUT /gaurd/update-guard-type { _id, title }. */
export async function saveEmployeeType(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const mode = id ? "edit" : "add";
  const session = await panelAllowedTo(mode === "add" ? peopleAccess.employeeTypeAdd : peopleAccess.employeeTypeEdit);
  if (refusedBy(session)) return session;
  if (mode === "edit" && !isObjectId(id)) return fail({ kind: "network" });
  const checked = employeeTypeSchema(mode).safeParse({ title: text(values.title, 200) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result =
    mode === "add"
      ? await actionApi("/gaurd/add-guard-type", { method: "POST", lang, body: { title: checked.data.title } }, session)
      : await actionApi("/gaurd/update-guard-type", { method: "PUT", lang, body: { _id: id, title: checked.data.title } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

/** PATCH /gaurd/active-guard-types?guardTypeId= (flips): read first. */
export async function setEmployeeTypeActive(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.employeeTypeEdit);
  if (refusedBy(session)) return session;
  const values = record(input);
  const id = text(values.id, 64);
  const want = values.active === true;
  if (!isObjectId(id)) return fail({ kind: "network" });
  const now = await currentActive("/gaurd/get-guard-types", text(values.search, 100), id, session, lang);
  if (!now.ok) return now;
  if (now.data === null) return failWith(t("companyPeople.errors.gone"));
  if (now.data === want) return ok(null, want ? t("companyPeople.status.alreadyOn") : t("companyPeople.status.alreadyOff"));
  const result = await actionApi("/gaurd/active-guard-types", { method: "PATCH", lang, query: { guardTypeId: id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}

/** DELETE /gaurd/delete-guard-type with `{ _id }` in the body (refused while employees have it). */
export async function deleteEmployeeType(input: unknown): Promise<ActionResult> {
  const { lang } = await actionContext();
  const session = await panelAllowedTo(peopleAccess.employeeTypeDelete);
  if (refusedBy(session)) return session;
  const id = text(record(input).id, 64);
  if (!isObjectId(id)) return fail({ kind: "network" });
  const result = await actionApi("/gaurd/delete-guard-type", { method: "DELETE", lang, body: { _id: id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, result.message);
}
