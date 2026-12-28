"use server";

import { refresh } from "next/cache";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import { toShift } from "@/lib/time/model";
import { instructionSchema, OBJECT_ID, shiftSchema } from "@/lib/time/schemas";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { cleanHtml } from "../sanitize";
import { timeCall, timeSession } from "../time-access";
import { fieldMessages } from "../team-access";

/*
 * Shifts and site instructions (inventory-company-time §1.1 and §1.6). Each action checks the same
 * key as its button (config/company-time.ts) and the form's own schema before the backend call.
 */

/** POST /shifting/add-shifting or PUT /shifting/update-shifting. */
export async function saveShift(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const checked = shiftSchema.safeParse({
    siteId: text(values.siteId, 64),
    shiftName: text(values.shiftName, 100),
    startTime: text(values.startTime, 5),
    endTime: text(values.endTime, 5),
    description: text(values.description, 5000),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const shift = checked.data;
  const name = shift.shiftName.trim();
  const body = { shiftName: name, startTime: shift.startTime, endTime: shift.endTime, description: shift.description.trim() };
  if (id) {
    if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
    const result = await timeCall("shiftEdit", "/shifting/update-shifting", { method: "PUT", body: { shiftingId: id, ...body } });
    if (!result.ok) return result;
    refresh();
    return ok(null, t("time.shifts.saved", { name }));
  }
  const result = await timeCall("shiftAdd", "/shifting/add-shifting", { method: "POST", body: { siteId: shift.siteId, ...body } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.shifts.added", { name }));
}

/**
 * PATCH /shifting/shifting-status flips the status, so the current one is read first: a page that is
 * out of date can't switch a shift the wrong way.
 */
export async function setShiftActive(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const siteId = text(values.siteId, 64);
  const active = values.active === true;
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const session = await timeSession("shiftEdit");
  if ("ok" in session) return session;
  const now = await actionApi<unknown>(
    "/shifting/shift-list",
    { lang, query: { page: 1, limit: 500, siteId: OBJECT_ID.test(siteId) ? siteId : undefined } },
    session,
  );
  if (!now.ok) return fail(now.error);
  const current = (Array.isArray(now.data) ? now.data : []).map(toShift).find((row) => row.id === id);
  if (!current) return failWith(t("time.errors.notFound"));
  const done = t(active ? "time.shifts.turnedOn" : "time.shifts.turnedOff", { name: current.name });
  if (current.active === active) {
    refresh();
    return ok(null, done);
  }
  const result = await actionApi("/shifting/shifting-status", { method: "PATCH", lang, query: { shiftingId: id } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, done);
}

/** DELETE /shifting/delete-shifting (refused while schedules use the shift). */
export async function deleteShift(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const result = await timeCall("shiftDelete", "/shifting/delete-shifting", { method: "DELETE", query: { shiftingId: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.shifts.deleted", { name: text(values.name, 100) }));
}

/** POST /instruction/create-instruction or PUT /instruction/update-instruction. The text is cleaned before it is stored. */
export async function saveInstruction(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const checked = instructionSchema.safeParse({
    site: text(values.site, 64),
    title: text(values.title, 300),
    description: text(values.description, 200_000),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const title = checked.data.title.trim();
  const description = cleanHtml(checked.data.description);
  if (description.length < 10) return failFields({ description: t("time.errors.descriptionLength") });
  if (id) {
    if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
    const result = await timeCall("instructionEdit", "/instruction/update-instruction", {
      method: "PUT",
      body: { _id: id, site: checked.data.site, title, description },
    });
    if (!result.ok) return result;
    refresh();
    return ok(null, t("time.instructions.saved", { title }));
  }
  const result = await timeCall("instructionAdd", "/instruction/create-instruction", {
    method: "POST",
    body: { site: checked.data.site, title, description },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.instructions.added", { title }));
}

/** DELETE /instruction/delete-instruction. */
export async function deleteInstruction(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const result = await timeCall("instructionDelete", "/instruction/delete-instruction", { method: "DELETE", query: { instructionId: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.instructions.deleted", { title: text(values.title, 300) }));
}
