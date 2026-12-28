"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { companyClock } from "@/server/time/load";
import { documentBody, OBJECT_ID, readUploaded, zonedInstant } from "@/lib/ops/common";
import {
  assignSchema,
  canAssign,
  canChange,
  canGiveToSite,
  canReply,
  incidentExportQuery,
  incidentSchema,
  readIncidentFilters,
  replyMode,
  replySchema,
  toAssignmentHistory,
  toIncident,
  type AssignmentEntry,
  type Incident,
} from "@/lib/ops/incidents";
import { hhmmInZone } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { arr, idOf, obj, str } from "@/lib/time/read";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { opsApi, opsSession, refused, type OpsSession } from "../ops/access";
import { fieldMessages } from "../team-access";
import { imageBase } from "../time/load";

/*
 * Incident reports (inventory-company-ops §1). Each action checks the same key as its button
 * (config/company-ops.ts), reads the report again and applies the same rule as the page
 * (lib/ops/incidents.ts) before the backend call, which checks once more.
 */

async function loadIncident(access: OpsSession, id: string): Promise<Incident | null> {
  const { lang } = await actionContext();
  const result = await opsApi(access, "/incident-report/get-incident-report-details", { query: { incidentReportId: id } });
  if (!result.ok || !result.data) return null;
  const row = toIncident(result.data, imageBase(), lang);
  return row.id ? row : null;
}

/** Site management files or changes one of its own reports (POST add- / PUT update-incident-report). */
export async function saveIncident(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const access = await opsSession("incidentFile");
  if (refused(access)) return access;
  const { zone, today } = companyClock(access.session);
  const now = { day: today, time: hhmmInZone(new Date().toISOString(), zone) };
  const checked = incidentSchema(now).safeParse({
    typeId: text(values.typeId, 64),
    date: text(values.date, 10),
    time: text(values.time, 5),
    subject: text(values.subject, 400),
    description: text(values.description, 4000),
    address: text(values.address, 600),
    lat: text(values.lat, 30),
    lng: text(values.lng, 30),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const files = readUploaded(values.files);
  if (files === null) return failWith(t("ops.files.failed"));
  const form = checked.data;
  const happenedAt = zonedInstant(form.date, form.time, zone);
  if (!happenedAt || Date.parse(happenedAt) > Date.now()) return failFields({ time: t("ops.incidents.errors.future") });
  const body: Record<string, unknown> = {
    incidentTypeId: form.typeId,
    subject: form.subject.trim(),
    description: form.description.trim(),
    incidentDate: happenedAt,
    document: files.map(documentBody),
  };
  if (form.address.trim()) body.address = { fullAddress: form.address.trim(), country: "Kuwait" };
  if (form.lat.trim() && form.lng.trim()) {
    body.latitude = Number(form.lat);
    body.longitude = Number(form.lng);
  }
  if (id) {
    if (!OBJECT_ID.test(id)) return failWith(t("ops.incidents.notFound"));
    const row = await loadIncident(access, id);
    if (!row) return failWith(t("ops.incidents.notFound"));
    if (!canChange(row, access.me)) return failWith(t("ops.incidents.lockedNow"));
    const result = await opsApi(access, "/incident-report/update-incident-report", { method: "PUT", body: { incidentReportId: id, ...body } });
    if (!result.ok) return result;
    refresh();
    return ok(null, t("ops.incidents.saved", { name: form.subject.trim() }));
  }
  const result = await opsApi(access, "/incident-report/add-incident-report", { method: "POST", body });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.incidents.filed", { name: form.subject.trim() }));
}

/** DELETE /incident-report/delete-incident-report: site management, its own report, while nobody has acted. */
export async function deleteIncident(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.incidents.notFound"));
  const access = await opsSession("incidentFile");
  if (refused(access)) return access;
  const row = await loadIncident(access, id);
  if (!row) return failWith(t("ops.incidents.notFound"));
  if (!canChange(row, access.me)) return failWith(t("ops.incidents.lockedNow"));
  const result = await opsApi(access, "/incident-report/delete-incident-report", { method: "DELETE", query: { incidentReportId: id }, body: { incidentReportId: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.incidents.deleted", { name: row.subject }));
}

/** The company's reply (POST add- or PUT update-company-incident-response); site management on reports given to it. */
export async function replyToIncident(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.incidents.notFound"));
  const checked = replySchema.safeParse({ action: text(values.action, 30), response: text(values.response, 2000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const files = readUploaded(values.files);
  if (files === null) return failWith(t("ops.files.failed"));
  const access = await opsSession("incidentRespond");
  if (refused(access)) return access;
  const row = await loadIncident(access, id);
  if (!row) return failWith(t("ops.incidents.notFound"));
  if (!canReply(row, access.me)) return failWith(t("ops.incidents.cannotReply"));
  const path = replyMode(row) === "add" ? "/incident-report/add-company-incident-response" : "/incident-report/update-company-incident-response";
  const result = await opsApi(access, path, {
    method: replyMode(row) === "add" ? "POST" : "PUT",
    body: { incidentReportId: id, action: checked.data.action, response: checked.data.response.trim(), document: files.map(documentBody) },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, checked.data.action === "close" ? t("ops.incidents.closed") : t("ops.incidents.replied"));
}

/** POST /incident-report/assign-incident-report: to a company role (and some of its people) or to site management. */
export async function assignIncident(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.incidents.notFound"));
  const checked = assignSchema.safeParse({
    assignType: text(values.assignType, 2),
    roleId: text(values.roleId, 64),
    site: text(values.site, 64),
    notes: text(values.notes, 1000),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const users = (Array.isArray(values.users) ? values.users : []).map((value) => text(value, 64)).filter((value) => OBJECT_ID.test(value)).slice(0, 50);
  const access = await opsSession("incidentAssign");
  if (refused(access)) return access;
  const row = await loadIncident(access, id);
  if (!row) return failWith(t("ops.incidents.notFound"));
  if (!canAssign(row)) return failWith(t("ops.incidents.alreadyAssigned"));
  const form = checked.data;
  if (form.assignType === "6" && !canGiveToSite(row)) return failFields({ assignType: t("ops.incidents.errors.notToFiler") });
  const body: Record<string, unknown> = { incidentReportId: id, assignType: Number(form.assignType), assignmentNotes: form.notes.trim() || null };
  if (form.assignType === "4") {
    const roleName = text(values.roleName, 200);
    Object.assign(body, { assignToRoleId: form.roleId, roleCode: roleName || undefined, assignToUserIds: users });
  } else {
    Object.assign(body, { assignToSiteManagementId: form.site, assignToUserIds: [form.site] });
  }
  const result = await opsApi(access, "/incident-report/assign-incident-report", { method: "POST", body });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.incidents.assigned", { name: row.subject }));
}

/** People of a role, for the assign form (GET /common/role-users?module=incident-reports). */
export async function loadIncidentRoleUsers(input: unknown): Promise<ActionResult<Option[]>> {
  const roleId = text(record(input).roleId, 64);
  if (!OBJECT_ID.test(roleId)) return ok([]);
  const access = await opsSession("incidentAssign");
  if (refused(access)) return access;
  const result = await opsApi(access, "/common/role-users", { query: { module: "incident-reports", roleId } });
  if (!result.ok) return result;
  return ok(
    arr(result.data)
      .map((entry) => ({ value: idOf(entry), label: str(obj(entry).name) }))
      .filter((entry) => entry.value && entry.label),
  );
}

/** GET /incident-report/incident-assignment-history. */
export async function loadIncidentHistory(input: unknown): Promise<ActionResult<AssignmentEntry[]>> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.incidents.notFound"));
  const access = await opsSession("incidentHistory");
  if (refused(access)) return access;
  const result = await opsApi(access, "/incident-report/incident-assignment-history", { query: { incidentReportId: id } });
  if (!result.ok) return result;
  return ok(toAssignmentHistory(result.data));
}

/** GET /incident-report/export-incident-reports, Excel or PDF, for the list as filtered now. */
export async function exportIncidents(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const values = record(input);
  const format = values.format === "pdf" ? "pdf" : "excel";
  const access = await opsSession("incidentExport");
  if (refused(access)) return access;
  const filters = readIncidentFilters(record(values.filters) as Record<string, string>);
  return downloadFromBackend(
    "/incident-report/export-incident-reports",
    { lang, query: incidentExportQuery(filters, access.panel, format), fallbackName: format === "pdf" ? "incident-report.pdf" : "incident-report.xlsx" },
    access.session,
  );
}
