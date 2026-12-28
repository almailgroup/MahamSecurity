"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { OBJECT_ID } from "@/lib/ops/common";
import { readVisitorFilters, toVisitor, toVisitorId, visitorExportQuery, type VisitorId } from "@/lib/ops/visitors";
import { obj } from "@/lib/time/read";

import { actionContext, failWith, record, text } from "../action-helpers";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { opsApi, opsSession, refused } from "../ops/access";
import { companyClock, imageBase } from "../time/load";

/*
 * Visitors (inventory-company-ops §2). Guards register them in the app; here the company deletes
 * (owner, or staff with visitor_list + visitor_delete) and both panels export. Identity numbers and
 * pictures are fetched only when someone taps "Show ID".
 */

/** DELETE /visitor/delete-visitor/:id (not site management). */
export async function deleteVisitor(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.visitors.notFound"));
  const access = await opsSession("visitors", "visitorDelete");
  if (refused(access)) return access;
  const found = await opsApi(access, `/visitor/visitor-details/${id}`);
  if (!found.ok) return found;
  const visitor = toVisitor(obj(found.data).visitor, imageBase());
  if (!visitor.id) return failWith(t("ops.visitors.notFound"));
  const result = await opsApi(access, `/visitor/delete-visitor/${id}`, { method: "DELETE" });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.visitors.deleted", { name: visitor.name }));
}

/** GET /visitor/visitor-details/:id, only the identity part. */
export async function loadVisitorId(input: unknown): Promise<ActionResult<VisitorId>> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.visitors.notFound"));
  const access = await opsSession("visitors");
  if (refused(access)) return access;
  const result = await opsApi(access, `/visitor/visitor-details/${id}`);
  if (!result.ok) return result;
  return ok(toVisitorId(obj(result.data).visitor, imageBase()));
}

/** GET /visitor/export with the list's filters (an empty result is refused by the server). */
export async function exportVisitors(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const values = record(input);
  const format = values.format === "pdf" ? "pdf" : "excel";
  const access = await opsSession("visitorExport");
  if (refused(access)) return access;
  const filters = readVisitorFilters(record(values.filters) as Record<string, string>);
  const { today } = companyClock(access.session);
  return downloadFromBackend(
    "/visitor/export",
    { lang, query: visitorExportQuery(filters, access.panel, today, format), fallbackName: format === "pdf" ? "visitor-report.pdf" : "visitor-report.xlsx" },
    access.session,
  );
}
