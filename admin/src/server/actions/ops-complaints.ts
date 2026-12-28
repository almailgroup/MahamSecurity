"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { documentBody, idList, OBJECT_ID, readUploaded } from "@/lib/ops/common";
import {
  ASSIGN,
  assignChoices,
  canChangeOwn,
  complaintAssignSchema,
  complaintExportQuery,
  complaintReplySchema,
  complaintSchema,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  readComplaintFilters,
  toComplaint,
  type AssignTo,
  type Complaint,
} from "@/lib/ops/complaints";
import type { Option } from "@/lib/time/model";
import { arr, idOf, obj, str } from "@/lib/time/read";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { opsApi, opsSession, refused, type OpsSession } from "../ops/access";
import { fieldMessages } from "../team-access";
import { imageBase } from "../time/load";

/*
 * Complaints (inventory-company-ops §5.1). Each action reads the complaint again: the server's own
 * canApprove / canReassign / canReply decide, as on the page; then the backend checks once more.
 */

async function loadComplaint(access: Pick<OpsSession, "session">, id: string): Promise<Complaint | null> {
  const result = await opsApi(access, "/complain/get-complain-one-details", { query: { complainId: id } });
  if (!result.ok || !result.data) return null;
  const row = toComplaint(result.data, imageBase());
  return row.id ? row : null;
}

/** Site management files a complaint, or changes its own while the owner has not reviewed it. */
export async function saveComplaint(input: unknown): Promise<ActionResult<{ id: string }>> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const access = await opsSession("complaintFile");
  if (refused(access)) return access;
  const checked = complaintSchema.safeParse({ subject: text(values.subject, 200), description: text(values.description, 1000), priority: text(values.priority, 20) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const files = readUploaded(values.files);
  if (files === null) return failWith(t("ops.files.failed"));
  const form = checked.data;
  const body: Record<string, unknown> = {
    subject: form.subject.trim(),
    description: form.description.trim(),
    priority: COMPLAINT_PRIORITIES[(form.priority || "medium") as keyof typeof COMPLAINT_PRIORITIES],
    complainDocument: files.map(documentBody),
  };
  if (id) {
    if (!OBJECT_ID.test(id)) return failWith(t("ops.complaints.notFound"));
    const row = await loadComplaint(access, id);
    if (!row) return failWith(t("ops.complaints.notFound"));
    if (!canChangeOwn(row, access.me)) return failWith(t("ops.complaints.lockedNow"));
    const result = await opsApi(access, "/complain/update-complain", { method: "PUT", body: { complainId: id, ...body, removecomplainDocument: idList(values.removed) } });
    if (!result.ok) return result;
    refresh();
    return ok({ id }, t("ops.complaints.saved", { name: body.subject as string }));
  }
  const result = await opsApi(access, "/complain/add-complain", { method: "POST", body });
  if (!result.ok) return result;
  refresh();
  return ok({ id: idOf(result.data) }, t("ops.complaints.filedDone", { name: body.subject as string }));
}

/** DELETE /complain/delete-complain: only while waiting for the owner's review. */
export async function deleteComplaint(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.complaints.notFound"));
  const access = await opsSession("complaintDelete");
  if (refused(access)) return access;
  const row = await loadComplaint(access, id);
  if (!row) return failWith(t("ops.complaints.notFound"));
  if (row.review !== "pending" || (access.panel === "site" && !canChangeOwn(row, access.me))) return failWith(t("ops.complaints.lockedNow"));
  const result = await opsApi(access, "/complain/delete-complain", { method: "DELETE", query: { complainId: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.complaints.deleted", { name: row.subject }));
}

/** PUT /complain/update-complain-status: a reply and "In progress" or "Resolved". */
export async function replyToComplaint(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.complaints.notFound"));
  const access = await opsSession("complaintReply");
  if (refused(access)) return access;
  const checked = complaintReplySchema.safeParse({ status: text(values.status, 20), reply: text(values.reply, 1000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const files = readUploaded(values.files);
  if (files === null) return failWith(t("ops.files.failed"));
  const row = await loadComplaint(access, id);
  if (!row) return failWith(t("ops.complaints.notFound"));
  if (!row.canReply) return failWith(t("ops.complaints.cannotReply"));
  const status = checked.data.status as "inProgress" | "resolved";
  const result = await opsApi(access, "/complain/update-complain-status", {
    method: "PUT",
    body: { complainId: id, status: COMPLAINT_STATUSES[status], reply: checked.data.reply.trim() || undefined, replyDocument: files.map(documentBody) },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, status === "resolved" ? t("ops.complaints.resolved") : t("ops.complaints.replied"));
}

/** Approve and give it to someone (owner, PUT approve-complain), or give it to someone else (PUT reassign-complain). */
export async function assignComplaint(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.complaints.notFound"));
  const checked = complaintAssignSchema.safeParse({
    assignTo: text(values.assignTo, 20),
    roleId: text(values.roleId, 64),
    supervisor: text(values.supervisor, 64),
    site: text(values.site, 64),
    notes: text(values.notes, 1000),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const access = await opsSession("complaintReassign");
  if (refused(access)) return access;
  const row = await loadComplaint(access, id);
  if (!row) return failWith(t("ops.complaints.notFound"));
  const approving = row.canApprove;
  if (!approving && !row.canReassign) return failWith(t("ops.complaints.cannotAssign"));
  const form = checked.data;
  const to = form.assignTo as AssignTo;
  if (!assignChoices(row.filed).includes(to)) return failFields({ assignTo: t("ops.complaints.errors.assignTo") });
  const users = to === "role" ? (Array.isArray(values.users) ? values.users : []).map((value) => text(value, 64)).filter((value) => OBJECT_ID.test(value)) : [];
  const assignTo = to === "role" ? form.roleId : to === "supervisor" ? form.supervisor : form.site;
  const result = await opsApi(access, approving ? "/complain/approve-complain" : "/complain/reassign-complain", {
    method: "PUT",
    body: { complainId: id, assignType: ASSIGN[to], assignTo, assignToUserIds: users, assignmentNotes: form.notes.trim() || undefined },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, approving ? t("ops.complaints.approved") : t("ops.complaints.reassigned"));
}

/** People of a role (GET /common/role-users?module=complain). */
export async function loadComplaintRoleUsers(input: unknown): Promise<ActionResult<Option[]>> {
  const roleId = text(record(input).roleId, 64);
  if (!OBJECT_ID.test(roleId)) return ok([]);
  const access = await opsSession("complaintReassign");
  if (refused(access)) return access;
  const result = await opsApi(access, "/common/role-users", { query: { module: "complain", roleId } });
  if (!result.ok) return result;
  return ok(
    arr(result.data)
      .map((entry) => ({ value: idOf(entry), label: str(obj(entry).name) }))
      .filter((entry) => entry.value && entry.label),
  );
}

/** GET /complain/export-complain (company only: the server refuses site management). */
export async function exportComplaints(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const values = record(input);
  const format = values.format === "pdf" ? "pdf" : "excel";
  const access = await opsSession("complaintExport");
  if (refused(access)) return access;
  const filters = readComplaintFilters(record(values.filters) as Record<string, string>);
  const owner = access.session.user.userType === 3;
  return downloadFromBackend(
    "/complain/export-complain",
    { lang, query: complaintExportQuery(filters, owner, format), fallbackName: format === "pdf" ? "complain-report.pdf" : "complain-report.xlsx" },
    access.session,
  );
}
