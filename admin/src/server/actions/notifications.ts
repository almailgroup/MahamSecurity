"use server";

import { refresh } from "next/cache";

import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isObjectId } from "@/lib/team/list-params";

import { actionContext, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { readSessionUncached } from "../session/store";

/* The bell's notifications (routes/notification): every signed-in account, no permission key. */

async function call(path: string, method: "PUT" | "DELETE", notificationId?: string): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (notificationId !== undefined && !isObjectId(notificationId)) return fail({ kind: "network" });
  const result = await actionApi(path, { method, lang, query: notificationId ? { notificationId } : undefined }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  const done: Record<string, string> = {
    "/notification/read-all": t("notifications.done.readAll"),
    "/notification/delete": t("notifications.done.deleted"),
    "/notification/delete-all": t("notifications.done.deletedAll"),
  };
  return ok(null, done[path]);
}

/** PUT /notification/read?notificationId=. */
export async function markNotificationRead(input: unknown): Promise<ActionResult> {
  return call("/notification/read", "PUT", text(record(input).id, 64));
}

/** PUT /notification/read-all. */
export async function markAllNotificationsRead(): Promise<ActionResult> {
  return call("/notification/read-all", "PUT");
}

/** DELETE /notification/delete?notificationId=. */
export async function deleteNotification(input: unknown): Promise<ActionResult> {
  return call("/notification/delete", "DELETE", text(record(input).id, 64));
}

/** DELETE /notification/delete-all. */
export async function deleteAllNotifications(): Promise<ActionResult> {
  return call("/notification/delete-all", "DELETE");
}
