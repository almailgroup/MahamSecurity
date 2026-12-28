"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { localizePath } from "@/i18n/config";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isolate } from "@/lib/comms/bidi";
import { isObjectId } from "@/lib/companies/list";
import {
  assignTicketSchema,
  assignTypeOf,
  companyTicketQuery,
  createTicketSchema,
  readTicketFilters,
} from "@/lib/company-comms/tickets";
import { kindOfKey, messageTypeFor, type FileKind } from "@/lib/media/files";
import { searchPattern } from "@/lib/team/list-params";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { commsPanelOf, commsSession } from "../comms-access";
import { fieldMessages, isRefused } from "../team-access";

/*
 * Support tickets in the Company and Site panels (inventory-company-ops §6.1): a new ticket, giving
 * a ticket of an employee, a site or a site supervisor to someone (approve or assign), the people
 * of a role, and the export. Reading, replying and closing use the shared actions in support.ts.
 */

const files = (value: unknown) => (Array.isArray(value) ? value : []).map((key) => text(key, 300)).filter(Boolean).slice(0, 5);

/** POST /support/create-ticket: subject, first message and up to five files (keys already uploaded). */
export async function createTicket(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await commsSession(null, "supportCreate");
  if (isRefused(session)) return session;
  const values = record(input);
  const checked = createTicketSchema.safeParse({ subject: text(values.subject, 300), message: text(values.message, 2000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const media = files(values.files);
  const kinds = media.map(kindOfKey).filter((kind): kind is FileKind => kind !== "file");
  if (kinds.length !== media.length) return failWith(t("support.errors.fileType"));
  const result = await actionApi<{ _id?: unknown; ticketId?: unknown }>(
    "/support/create-ticket",
    {
      method: "POST",
      lang,
      body: { subject: checked.data.subject, message: checked.data.message, mediaMessage: media, msgType: messageTypeFor(kinds, "support") },
    },
    session,
  );
  if (!result.ok) return fail(result.error);
  refresh();
  const panel = commsPanelOf(session.user.userType) ?? "company";
  const id = String(result.data?.ticketId ?? result.data?._id ?? "");
  const list = localizePath(lang, panel === "site" ? "/site/support" : "/company/support");
  redirect(isObjectId(id) ? `${list}/${id}?created=1` : `${list}?created=1`);
}

/**
 * Give a ticket to someone: POST /support/approve-ticket while it waits for the owner's review
 * (owner only), POST /support/assign-ticket after it came back (escalated).
 */
export async function giveTicket(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const values = record(input);
  const mode = values.mode === "approve" ? "approve" : "assign";
  const session = await commsSession(null, mode === "approve" ? "supportApprove" : "supportAssign");
  if (isRefused(session)) return session;
  const ticketId = text(values.ticketId, 64);
  if (!isObjectId(ticketId)) return fail({ kind: "network" });
  const checked = assignTicketSchema.safeParse({
    assignTo: text(values.assignTo, 20),
    roleId: text(values.roleId, 64),
    supervisor: text(values.supervisor, 64),
    site: text(values.site, 64),
    notes: text(values.notes, 2000),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const userIds = (Array.isArray(values.userIds) ? values.userIds : []).map((id) => text(id, 64)).filter(isObjectId).slice(0, 100);
  const { assignTo, roleId, supervisor, site, notes } = checked.data;
  const target = assignTo === "role" ? roleId : assignTo === "supervisor" ? supervisor : site;
  const body = {
    ticketId,
    assignType: assignTypeOf(assignTo),
    ...(target ? { assignTo: target } : {}),
    ...(assignTo === "role" && userIds.length > 0 ? { assignToUserIds: userIds } : {}),
    ...(notes ? { assignmentNotes: notes } : {}),
  };
  if (mode === "assign" && !body.assignTo) return failFields({ site: t("companyComms.support.errors.siteRequired") });
  const result = await actionApi(mode === "approve" ? "/support/approve-ticket" : "/support/assign-ticket", { method: "POST", lang, body }, session);
  if (!result.ok) {
    if (result.error.kind === "fields") {
      const names: Record<string, string> = { assignTo: assignTo === "role" ? "roleId" : assignTo, assignmentNotes: "notes", assignToUserIds: "roleId" };
      return fail({ kind: "fields", fields: Object.fromEntries(Object.entries(result.error.fields).map(([key, message]) => [names[key] ?? key, message])) });
    }
    return fail(result.error);
  }
  refresh();
  return ok(null, t("companyComms.support.give.done", { subject: isolate(text(values.subject, 200) || t("support.thisTicket"), lang) }));
}

export type RoleUser = { id: string; name: string };

/** GET /common/role-users?module=support&roleId=: the people of a company role. */
export async function loadTicketRoleUsers(input: unknown): Promise<ActionResult<RoleUser[]>> {
  const { lang } = await actionContext();
  const session = await commsSession(null, "supportAssign");
  if (isRefused(session)) return session;
  const roleId = text(record(input).roleId, 64);
  if (!isObjectId(roleId)) return ok([]);
  const result = await actionApi<unknown>("/common/role-users", { lang, query: { module: "support", roleId } }, session);
  if (!result.ok) return result;
  const list = Array.isArray(result.data) ? result.data : [];
  return ok(
    list.flatMap((entry) => {
      const user = record(entry);
      const id = text(user._id, 64);
      const name = text(user.name, 200).trim();
      return isObjectId(id) && name ? [{ id, name }] : [];
    }),
  );
}

/** GET /support/export-ticket with the list's filters ("Asked to us" only): Excel (1) or PDF (2). */
export async function exportCompanyTickets(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const session = await commsSession(null, "supportExport");
  if (isRefused(session)) return session;
  const values = record(input);
  const format = values.format === "pdf" ? 2 : 1;
  const filters = readTicketFilters({ ...(record(values.filters) as Record<string, string>), tab: "ours" }, "company");
  return downloadFromBackend(
    "/support/export-ticket",
    {
      lang,
      query: { ...companyTicketQuery(filters), search: filters.search ? searchPattern(filters.search) : undefined, exportType: format },
      fallbackName: format === 2 ? "help-requests.pdf" : "help-requests.xlsx",
    },
    session,
  );
}
