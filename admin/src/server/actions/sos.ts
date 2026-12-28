"use server";

import { refresh } from "next/cache";

import { sosAccess } from "@/config/comms-access";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { readSosFilters, replySchema } from "@/lib/sos/alerts";
import { isObjectId } from "@/lib/team/list-params";

import { actionContext, failFields, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { commsSession } from "../comms-access";
import { fieldMessages, isRefused } from "../team-access";

/** POST /sos/response: a reply that the guard and everyone watching the alert see. */
export async function replyToSos(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await commsSession(sosAccess.reply, "sosReply");
  if (isRefused(session)) return session;
  const values = record(input);
  const sosId = text(values.sosId, 64);
  if (!isObjectId(sosId)) return fail({ kind: "network" });
  const checked = replySchema.safeParse({ message: text(values.message, 1000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await actionApi("/sos/response", { method: "POST", lang, body: { sosId, message: checked.data.message } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("sos.reply.sent"));
}

/** GET /sos/export?startDate&endDate&exportType: Excel (1) or PDF (2). */
export async function exportSos(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const session = await commsSession(sosAccess.export, "sosExport");
  if (isRefused(session)) return session;
  const values = record(input);
  const format = values.format === "pdf" ? 2 : 1;
  const filters = readSosFilters(record(values.filters) as Record<string, string>);
  return downloadFromBackend(
    "/sos/export",
    {
      lang,
      query: { startDate: filters.start || undefined, endDate: filters.end || undefined, exportType: format },
      fallbackName: format === 2 ? "sos-alerts.pdf" : "sos-alerts.xlsx",
    },
    session,
  );
}
