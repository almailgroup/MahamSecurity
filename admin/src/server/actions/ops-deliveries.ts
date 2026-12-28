"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { documentBody, OBJECT_ID, readUploaded, zonedInstant } from "@/lib/ops/common";
import { canClose, deliverySchema, handleSchema, kindSchema, toDelivery, toKind } from "@/lib/ops/deliveries";
import { hhmmInZone } from "@/lib/time/format";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { opsApi, opsSession, refused } from "../ops/access";
import { fieldMessages } from "../team-access";
import { companyClock, imageBase } from "../time/load";

/*
 * Deliveries (inventory-company-ops §4.2). Site management asks for, approves and closes
 * deliveries; the company reads them and keeps the delivery kinds.
 */

/** POST /delivery/create: site management asks guards to watch for a parcel. */
export async function createDelivery(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const access = await opsSession("deliveryHandle");
  if (refused(access)) return access;
  const { zone, today } = companyClock(access.session);
  const now = { day: today, time: hhmmInZone(new Date().toISOString(), zone) };
  const checked = deliverySchema(now).safeParse({ kind: text(values.kind, 64), date: text(values.date, 10), time: text(values.time, 5), comment: text(values.comment, 4000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const files = readUploaded(values.files);
  if (files === null) return failWith(t("ops.files.failed"));
  if (files.length === 0) return failFields({ files: t("ops.deliveries.errors.files") });
  const expectedAt = zonedInstant(checked.data.date, checked.data.time, zone);
  if (!expectedAt || Date.parse(expectedAt) <= Date.now()) return failFields({ time: t("ops.deliveries.errors.past") });
  const result = await opsApi(access, "/delivery/create", {
    method: "POST",
    body: { deliveryType: checked.data.kind, comment: checked.data.comment.trim(), expectedAt, documents: files.map((file) => ({ ...documentBody(file), description: "" })) },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.deliveries.created"));
}

/** POST /delivery/review (approve, comment required) or /delivery/close (comment optional). */
export async function handleDelivery(input: unknown): Promise<ActionResult> {
  const { t, lang } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const step = values.step === "close" ? "close" : "approve";
  if (!OBJECT_ID.test(id)) return failWith(t("ops.deliveries.notFound"));
  const access = await opsSession("deliveryHandle");
  if (refused(access)) return access;
  const checked = handleSchema(step).safeParse({ comment: text(values.comment, 4000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const found = await opsApi(access, "/delivery/details", { query: { deliveryId: id } });
  if (!found.ok) return found;
  const row = toDelivery(found.data, imageBase(), lang);
  if (step === "approve" ? row.status !== "received" : !canClose(row)) return failWith(t("ops.deliveries.changed"));
  const comment = checked.data.comment.trim();
  const result =
    step === "approve"
      ? await opsApi(access, "/delivery/review", { method: "POST", body: { deliveryId: id, action: "approve", comment } })
      : await opsApi(access, "/delivery/close", { method: "POST", body: { deliveryId: id, ...(comment ? { comment } : {}) } });
  if (!result.ok) return result;
  refresh();
  return ok(null, step === "approve" ? t("ops.deliveries.approved") : t("ops.deliveries.closed"));
}

/** POST or PUT /delivery/types: a delivery kind's names. */
export async function saveDeliveryKind(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (id && !OBJECT_ID.test(id)) return failWith(t("ops.deliveries.kindNotFound"));
  const access = await opsSession(id ? "deliveryTypeEdit" : "deliveryTypeAdd");
  if (refused(access)) return access;
  const checked = kindSchema.safeParse({ en: text(values.en, 200), ar: text(values.ar, 200), hi: text(values.hi, 200), ur: text(values.ur, 200) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const title = { en: checked.data.en.trim(), ar: checked.data.ar.trim(), hi: checked.data.hi.trim(), ur: checked.data.ur.trim() };
  const result = await opsApi(access, "/delivery/types", { method: id ? "PUT" : "POST", body: id ? { _id: id, title } : { title } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t(id ? "ops.deliveries.kindSaved" : "ops.deliveries.kindAdded", { name: title.en }));
}

/** PATCH /delivery/types/status: switch a kind on or off. */
export async function toggleDeliveryKind(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.deliveries.kindNotFound"));
  const access = await opsSession("deliveryTypeEdit");
  if (refused(access)) return access;
  const result = await opsApi(access, "/delivery/types/status", { method: "PATCH", body: { typeId: id } });
  if (!result.ok) return result;
  refresh();
  const kind = toKind(result.data);
  return ok(null, kind.id && !kind.active ? t("ops.deliveries.kindOff") : t("ops.deliveries.kindChanged"));
}
