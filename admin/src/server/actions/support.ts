"use server";

import { refresh } from "next/cache";

import { supportAccess } from "@/config/comms-access";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { kindOfKey, messageTypeFor, type FileKind } from "@/lib/media/files";
import {
  assignSchema,
  ASSIGN_TO_SUB_ADMIN,
  readTicketFilters,
  replySchema,
  ticketQuery,
  toHistory,
  toTicketMessage,
  type HistoryEntry,
  type TicketMessage,
} from "@/lib/support/tickets";
import { isObjectId, readMeta, searchPattern, type PageMeta } from "@/lib/team/list-params";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { commsSession } from "../comms-access";
import { fieldMessages, isRefused, sessionAllowedTo } from "../team-access";
import { isolate } from "@/lib/comms/bidi";

/*
 * Support tickets (inventory-admin-comms §6, routes/supportTicket/supportTicketRoutes.ts). Each
 * action checks the same rule as the screen before calling the backend, which checks it again.
 * Reading, replying to and closing a ticket are shared with the Company and Site panels (C6): a
 * company account passes on the panel's support page, and the backend checks the keys of tickets
 * raised by employees, sites and site supervisors (checkSupervisorManagedSupportTicketPermission).
 */

const MESSAGES_PER_PAGE = 30;

/** GET /support/chat-list: one page of a ticket's messages (newest first from the server). */
export async function loadTicketMessages(input: unknown): Promise<ActionResult<{ messages: TicketMessage[]; meta: PageMeta }>> {
  const { lang } = await actionContext();
  const session = await commsSession(supportAccess.chat, "support");
  if (isRefused(session)) return session;
  const values = record(input);
  const ticketId = text(values.ticketId, 64);
  const page = Math.max(1, Math.min(10_000, Math.trunc(Number(values.page)) || 1));
  if (!isObjectId(ticketId)) return fail({ kind: "network" });
  const result = await actionApi<unknown>(
    "/support/chat-list",
    { lang, query: { ticketId, page, limit: MESSAGES_PER_PAGE } },
    session,
  );
  if (!result.ok) return result;
  const list = Array.isArray(result.data) ? result.data : [];
  const messages = list.map(toTicketMessage).filter((message): message is TicketMessage => message !== null);
  return ok({ messages, meta: readMeta(result.meta, { page, limit: MESSAGES_PER_PAGE }, messages.length) });
}

/** POST /support/send-message with text and/or files already uploaded (their keys). */
export async function sendTicketMessage(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await commsSession(supportAccess.send, "support");
  if (isRefused(session)) return session;
  const values = record(input);
  const ticketId = text(values.ticketId, 64);
  if (!isObjectId(ticketId)) return fail({ kind: "network" });
  const files = (Array.isArray(values.files) ? values.files : []).map((key) => text(key, 300)).filter(Boolean);
  const checked = replySchema.safeParse({ message: text(values.message, 4000), files });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const kinds = checked.data.files.map(kindOfKey).filter((kind): kind is FileKind => kind !== "file");
  if (kinds.length !== checked.data.files.length) return failWith(t("support.errors.fileType"));

  const body = {
    ticketId,
    message: checked.data.message,
    mediaMessage: checked.data.files,
    msgType: messageTypeFor(kinds, "support"),
  };
  const result = await actionApi("/support/send-message", { method: "POST", lang, body }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null);
}

/** DELETE /support/close-ticket?ticketId=. */
export async function closeTicket(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await commsSession(supportAccess.close, "support");
  if (isRefused(session)) return session;
  const values = record(input);
  const ticketId = text(values.ticketId, 64);
  if (!isObjectId(ticketId)) return fail({ kind: "network" });
  const result = await actionApi("/support/close-ticket", { method: "DELETE", lang, query: { ticketId } }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("support.closed", { subject: isolate(text(values.subject, 200) || t("support.thisTicket"), lang) }));
}

/** GET /support/escalation-history?ticketId=. */
export async function loadTicketHistory(input: unknown): Promise<ActionResult<HistoryEntry[]>> {
  const { lang } = await actionContext();
  const session = await commsSession(supportAccess.list, "support");
  if (isRefused(session)) return session;
  const ticketId = text(record(input).ticketId, 64);
  if (!isObjectId(ticketId)) return fail({ kind: "network" });
  const result = await actionApi<unknown>("/support/escalation-history", { lang, query: { ticketId } }, session);
  if (!result.ok) return result;
  return ok(toHistory(result.data));
}

export type SupportRole = { id: string; name: string };
export type RoleUser = { id: string; name: string; email: string };

/** GET /common/roles-list?module=support: sub admin roles that can answer tickets (platform owner only). */
export async function loadSupportRoles(): Promise<ActionResult<SupportRole[]>> {
  const { lang } = await actionContext();
  const session = await sessionAllowedTo(supportAccess.assign);
  if (isRefused(session)) return session;
  const result = await actionApi<unknown>("/common/roles-list", { lang, query: { module: "support" } }, session);
  if (!result.ok) return result;
  const list = Array.isArray(result.data) ? result.data : [];
  return ok(
    list.flatMap((entry) => {
      const role = record(entry);
      const id = text(role._id, 64);
      const name = text(role.roleName, 200).trim();
      return isObjectId(id) && name ? [{ id, name }] : [];
    }),
  );
}

/** GET /common/role-users?module=support&roleId=: active sub admins of that role. */
export async function loadRoleUsers(input: unknown): Promise<ActionResult<RoleUser[]>> {
  const { lang } = await actionContext();
  const session = await sessionAllowedTo(supportAccess.assign);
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
      return isObjectId(id) && name ? [{ id, name, email: text(user.email, 200) }] : [];
    }),
  );
}

/** POST /support/assign-ticket: give a ticket to a sub admin role (and, if chosen, some of its people). */
export async function assignTicket(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await sessionAllowedTo(supportAccess.assign);
  if (isRefused(session)) return session;
  const values = record(input);
  const ticketId = text(values.ticketId, 64);
  if (!isObjectId(ticketId)) return fail({ kind: "network" });
  const checked = assignSchema.safeParse({
    roleId: text(values.roleId, 64),
    userIds: (Array.isArray(values.userIds) ? values.userIds : []).map((id) => text(id, 64)),
    notes: text(values.notes, 2000),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const body = {
    ticketId,
    assignType: ASSIGN_TO_SUB_ADMIN,
    assignTo: checked.data.roleId,
    ...(checked.data.userIds.length > 0 ? { assignToUserIds: checked.data.userIds } : {}),
    ...(checked.data.notes ? { assignmentNotes: checked.data.notes } : {}),
  };
  const result = await actionApi("/support/assign-ticket", { method: "POST", lang, body }, session);
  if (!result.ok) return fail(result.error);
  refresh();
  return ok(null, t("support.assign.done", { subject: isolate(text(values.subject, 200) || t("support.thisTicket"), lang) }));
}

/** GET /support/export-ticket with the list's filters: an Excel (1) or PDF (2) file. */
export async function exportTickets(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const session = await sessionAllowedTo(supportAccess.list);
  if (isRefused(session)) return session;
  const values = record(input);
  const format = values.format === "pdf" ? 2 : 1;
  const filters = readTicketFilters(record(values.filters) as Record<string, string>);
  return downloadFromBackend(
    "/support/export-ticket",
    {
      lang,
      query: {
        ...ticketQuery(filters),
        search: filters.search ? searchPattern(filters.search) : undefined,
        exportType: format,
      },
      fallbackName: format === 2 ? "support-tickets.pdf" : "support-tickets.xlsx",
    },
    session,
  );
}
