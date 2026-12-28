/**
 * Messages in the Company and Site panels on the practice server (batch C6): support tickets,
 * SOS, bell notifications, news and announcements, send notification and email, and the company's
 * app pages, like backend supportChatController, sosController, notificationController,
 * news/announcementController, sendNotification/sendEmailController and cmsController for a
 * company owner (3), company staff (4) and site management (6).
 *
 * The Admin practice routes (comms.mjs, content.mjs, company-ops.mjs) keep their handlers for
 * Admin accounts: their routes are widened here to the company types, which get the handlers
 * below. Staff role permissions are checked inside these handlers, as the backend's routes do.
 * New paths (create-ticket, approve-ticket, guard-default-site, send-alert) are listed at the end.
 */
import {
  comms,
  COMPANY_TYPES,
  companyContacts,
  companyOf,
  hasKeys,
  isCompanyType,
  MANAGED_TYPES,
  siteOfPerson,
  sosReceivers,
  visibleCompanySos,
  visibleCompanyTickets,
} from "../lib/company-chat.mjs";
import { seal } from "../lib/envelope.mjs";
import { allPeople, fail, findPerson, UserType } from "../lib/helpers.mjs";
import { verifyToken } from "../lib/jwt.mjs";
import { HttpError } from "../lib/server.mjs";

import commsRoutes, { pdfBytes } from "./comms.mjs";
import { paging, pattern } from "./companies.mjs";
import opsRoutes from "./company-ops.mjs";
import contentRoutes, { toDocuments, validatePost, validateSend } from "./content.mjs";

const { COMPANY, COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR } = UserType;
const COMPANY_SIDE = [COMPANY, COMPANY_ROLE];
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const LANGS = ["en", "ar", "hi", "ur"];
const Ticket = { CLOSE: 0, OPEN: 1, RESPONSE: 2 };
const Review = { PENDING: 0, APPROVED: 1, ESCALATED: 2 };
const AssignType = { ROLE: 4, SITE: 6, SUPERVISOR: 8 };
const KEY = {
  list: "supervisor_support_ticket_list",
  chat: "supervisor_support_ticket_view_chat",
  send: "supervisor_support_ticket_send_message",
  close: "supervisor_support_ticket_close",
};
/** Kuwait: the company days of the practice companies (attendanceTimezone Asia/Kuwait). */
const ZONE = "+03:00";

let counter = 0;
const newId = () => {
  counter += 1;
  return `67c6f${Date.now().toString(16).slice(-8).padStart(8, "0")}${counter.toString(16).padStart(11, "0")}`;
};
const nowIso = () => new Date().toISOString();
const newest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || String(b._id).localeCompare(String(a._id));
const live = (state) => state.realtime ?? { toUser() {}, toRoom() {}, toAdmins() {} };

/** The role permissions a route asks of company staff (406 like checkUserPermissionMiddleware). */
function needs(ctx, ...names) {
  if (!hasKeys(ctx.db, ctx.user, ...names)) fail(406, ctx.t("permission.module_access_denied"));
}
function needsAny(ctx, ...names) {
  if (ctx.user.userType === COMPANY_ROLE && !names.some((name) => hasKeys(ctx.db, ctx.user, name))) fail(406, ctx.t("permission.module_access_denied"));
}

function ref(db, id) {
  const person = id ? findPerson(db, id) : null;
  return person
    ? { _id: person._id, name: person.name, email: person.email ?? "", profileImage: person.profileImage ?? "", userType: person.userType, isActive: person.isActive, isDeleted: 0 }
    : null;
}
const nameOf = (db, id) => (id ? (findPerson(db, id)?.name ?? "") : "");

/** `YYYY-MM-DD` as a company day. */
function inDays(value, from, to) {
  const at = Date.parse(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(from ?? "")) && at < Date.parse(`${from}T00:00:00.000${ZONE}`)) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(to ?? "")) && at > Date.parse(`${to}T23:59:59.999${ZONE}`)) return false;
  return true;
}

/** A bell notification and the live count, like createNotification + socket notificationCount. */
function notify(ctx, receiverIds, fields) {
  const db = ctx.db ?? ctx.state.db;
  for (const receiverId of [...new Set(receiverIds)].filter(Boolean)) {
    const row = { _id: newId(), ticketId: null, sosId: null, contents: null, isDeleted: 0, isRead: false, createdAt: nowIso(), receiverId, senderId: ctx.user?._id ?? null, ...fields };
    db.notifications.push(row);
    const count = db.notifications.filter((entry) => entry.receiverId === receiverId && entry.isDeleted === 0 && !entry.isRead).length;
    live(ctx.state).toUser(receiverId, "notification", { type: "new", data: notificationRow(db, row) });
    live(ctx.state).toUser(receiverId, "notificationCount", { count });
  }
}

/* Patching the Admin routes ------------------------------------------------------------------- */

function take(list, method, path) {
  const route = list.find((entry) => entry.method === method && entry.path === path);
  if (!route) throw new Error(`company-comms: no route ${method} ${path} to widen`);
  return route;
}

/** Company accounts of `types` get `handler`; everyone else keeps the route's own handler. */
function widen(list, method, path, handler, types = COMPANY_TYPES) {
  const route = take(list, method, path);
  const original = route.handler;
  if (route.auth.length > 0) route.auth = [...new Set([...route.auth, ...types])];
  route.handler = (ctx) => (types.includes(ctx.user?.userType) ? handler(ctx) : original(ctx));
}

function translate(db, lang) {
  const table = { ...(db.messages?.en ?? {}), ...(lang === "ar" ? (db.messages?.ar ?? {}) : {}) };
  return (key, values = {}) => String(table[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name) => String(values[name] ?? ""));
}

/** The signed-in person of a prefix request, or null (the route's own handler then answers). */
function peek({ req, state, env }) {
  const header = String(req.headers.authorization ?? "");
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const payload = token ? verifyToken(token, env.MOCK_JWT_ACCESS_SECRET) : null;
  if (!payload?.id || !(state.sessions.get(payload.id) ?? []).some((entry) => entry.accessToken === token)) return null;
  const user = allPeople(state.db).find((entry) => entry._id === payload.id && entry.isDeleted === 0 && entry.isActive === 1);
  return isCompanyType(user) ? user : null;
}

/** Prefix routes (a path with an id, or a file): company accounts get `handler`. */
function widenPrefix(list, prefix, handler) {
  const route = list.find((entry) => entry.prefix === prefix);
  if (!route) throw new Error(`company-comms: no prefix route ${prefix}`);
  const original = route.handler;
  route.handler = async (raw) => {
    const user = peek(raw);
    if (!user) return original(raw);
    const { req, res, url, state, env, sendJson } = raw;
    const lang = req.headers.lang === "ar" ? "ar" : "en";
    const ctx = { user, state, lang, query: Object.fromEntries(url.searchParams), path: url.pathname, t: translate(state.db, lang), get db() { return state.db; } };
    try {
      const result = await handler(ctx);
      if (result?.file) {
        res.writeHead(200, {
          "Content-Type": result.file.format === 2 ? "application/pdf" : "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${result.file.name}"`,
          "Content-Length": result.file.body.length,
        });
        return res.end(result.file.body);
      }
      const payload = { ...(result?.message ? { message: ctx.t(result.message) } : {}), ...(result?.data !== undefined ? { data: result.data } : {}) };
      sendJson(res, 200, req.headers.env === "test" ? payload : seal(payload, env.MAHAM_RESPONSE_KEY, env.MAHAM_RESPONSE_IV));
    } catch (error) {
      if (error instanceof HttpError) sendJson(res, error.status, { error: error.error });
      else {
        console.error("[mock]", error);
        sendJson(res, 500, { error: "Internal server error" });
      }
    }
  };
}

/** An export answer: CSV for Excel, a one-page PDF for PDF (as comms.mjs). */
function exportFile(ctx, name, header, rows) {
  const format = Number(ctx.query.exportType);
  if (![1, 2].includes(format)) fail(422, { exportType: "Export type is required." });
  const lines = [header, ...rows.map((row) => row.map((cell) => JSON.stringify(String(cell ?? ""))).join(","))];
  const body = format === 2 ? pdfBytes(lines.slice(0, 30).join(" | ")) : Buffer.from(`\ufeff${lines.join("\r\n")}`, "utf8");
  return { file: { name: `${name}.${format === 2 ? "pdf" : "csv"}`, format, body } };
}

/* Support tickets ----------------------------------------------------------------------------- */

const siteName = (db, id) => nameOf(db, id);

/** handedOver: the owner gave the ticket to a role, a site supervisor or a site. */
const handedOver = (ticket) =>
  ticket.reviewStatus === Review.APPROVED ||
  (ticket.reviewStatus === Review.ESCALATED && Boolean(ticket.assignToRoleId || ticket.assignToSiteManagementId || ticket.assignToSiteSupervisorId));

function canApprove(ticket, viewer) {
  if (!MANAGED_TYPES.includes(ticket.userType) || ticket.status === Ticket.CLOSE) return false;
  const unassigned = !ticket.assignToRoleId && !ticket.assignToSiteManagementId && !ticket.assignToSiteSupervisorId && ticket.assignToUserIds.length === 0;
  if (viewer.userType === COMPANY) return (ticket.reviewStatus === Review.PENDING && unassigned) || ticket.reviewStatus === Review.ESCALATED;
  if (viewer.userType === COMPANY_ROLE) return ticket.reviewStatus === Review.ESCALATED;
  return false;
}

function ticketRow(db, ticket, viewer) {
  const site = ticket.assignToSiteManagementId;
  const supervisor = ticket.assignToSiteSupervisorId;
  return {
    _id: ticket._id,
    ticketId: ticket._id,
    userId: ticket.userId,
    subject: ticket.subject,
    message: ticket.message,
    mediaMessage: ticket.mediaMessage,
    status: ticket.status,
    msgType: ticket.msgType,
    userType: ticket.userType,
    createdAt: ticket.createdAt,
    ticketNo: ticket.ticketNo,
    userData: ref(db, ticket.userId),
    reviewStatus: ticket.reviewStatus,
    assignType: ticket.assignType,
    assignToRoleId: ticket.assignToRoleId,
    assignToUserIds: ticket.assignToUserIds,
    assignToSiteManagementId: site,
    assignToSiteSupervisorId: supervisor,
    assignmentNotes: ticket.assignmentNotes,
    approvedAt: ticket.approvedAt,
    escalatedAt: ticket.escalatedAt,
    assignToRoleData: { roleName: ticket.assignToRoleName ?? undefined },
    assignToSiteManagementData: site ? { _id: site, name: siteName(db, site) } : null,
    assignToSiteSupervisorData: supervisor ? { _id: supervisor, name: nameOf(db, supervisor) } : null,
    assignedTo: ticket.assignToRoleName ?? (site ? siteName(db, site) : supervisor ? nameOf(db, supervisor) : ""),
    canApprove: canApprove(ticket, viewer),
  };
}

function chatRow(db, message) {
  const sender = ref(db, message.senderId);
  return {
    _id: message._id,
    ticketId: message.ticketId,
    message: message.message,
    mediaMessage: message.mediaMessage,
    msgType: message.msgType,
    createdAt: message.createdAt,
    senderId: message.senderId,
    name: sender?.name ?? "",
    userData: sender,
  };
}

function ticketFor(ctx, id) {
  const ticket = visibleCompanyTickets(ctx.db, ctx.user).find((row) => row._id === String(id ?? ""));
  if (!ticket) fail(404, ctx.t("support.Ticket_not_found"));
  return ticket;
}

/** Staff open a managed ticket's conversation with the list and view-chat keys (canShowSupportTicketChat). */
function needsChat(ctx, ticket, ...more) {
  if (MANAGED_TYPES.includes(ticket.userType)) needs(ctx, KEY.list, KEY.chat, ...more);
}

function filteredTickets(ctx) {
  const { db, user, query } = ctx;
  let rows = visibleCompanyTickets(db, user);
  const scope = String(query.listScope ?? "").toLowerCase();
  const firstType = Number(String(query.userType ?? "").split(",")[0]);
  if (user.userType === SITE_MANAGEMENT && scope === "own") rows = rows.filter((ticket) => ticket.userId === user._id && ticket.userType === SITE_MANAGEMENT);
  else if (user.userType === SITE_MANAGEMENT && scope === "assigned") {
    rows = rows.filter((ticket) => ticket.assignToSiteManagementId === user._id);
    if ([GUARD, SITE_SUPERVISOR].includes(firstType)) rows = rows.filter((ticket) => ticket.userType === firstType);
  } else if (query.userType) {
    const types = String(query.userType).split(",").map(Number);
    rows = rows.filter((ticket) => types.includes(ticket.userType));
  } else if (user.userType === COMPANY_ROLE && !hasKeys(db, user, KEY.list)) {
    rows = rows.filter((ticket) => COMPANY_SIDE.includes(ticket.userType));
  }
  if (query.status !== undefined && query.status !== "") rows = rows.filter((ticket) => ticket.status === Number(query.status));
  if (query.reviewStatus !== undefined && query.reviewStatus !== "") rows = rows.filter((ticket) => ticket.reviewStatus === Number(query.reviewStatus));
  rows = rows.filter((ticket) => inDays(ticket.createdAt, query.fromDate, query.toDate));
  const search = String(query.search ?? "");
  if (search) {
    const regex = pattern(search);
    rows = rows.filter((ticket) => [ticket.subject, ticket.message, ticket.ticketNo, nameOf(db, ticket.userId)].some((text) => regex.test(String(text ?? ""))));
  }
  const order = { [Ticket.OPEN]: 0, [Ticket.RESPONSE]: 1, [Ticket.CLOSE]: 2 };
  return [...rows].sort((a, b) => order[a.status] - order[b.status] || newest(a, b));
}

function history(ctx, ticket, action, assign = null, notes = "") {
  comms(ctx.db).ticketHistory.push({ _id: newId(), ticketId: ticket._id, action, actionBy: ref(ctx.db, ctx.user._id), actionAssign: assign, notes, createdAt: nowIso() });
}

/** approveTicket / assignTicket: to a company role (and some of its people), a site supervisor, or a site. */
function giveTicket(ctx, ticket, reviewStatus) {
  const { db, body, user } = ctx;
  const company = companyOf(user);
  const type = Number(body.assignType);
  const target = String(body.assignTo ?? "");
  const notes = String(body.assignmentNotes ?? "");
  if (notes.length > 500) fail(422, { assignmentNotes: "Notes cannot exceed 500 characters." });
  const fields = { assignToRoleId: null, assignToRoleName: null, assignToUserIds: [], assignToSiteManagementId: null, assignToSiteSupervisorId: null };
  let name = "";
  let receivers = [];
  if (type === AssignType.ROLE) {
    const role = db.roles.find((entry) => entry._id === target && entry.companyId === company && entry.status === 1);
    if (!role) fail(422, { assignTo: "Please choose a role." });
    const staff = allPeople(db).filter((entry) => entry.userType === COMPANY_ROLE && entry.companyId === company && entry.roleId === role._id && entry.isDeleted === 0);
    const ids = (Array.isArray(body.assignToUserIds) ? body.assignToUserIds : []).map(String);
    if (ids.some((id) => !staff.some((entry) => entry._id === id))) fail(422, { assignToUserIds: "Choose people who have this role." });
    Object.assign(fields, { assignToRoleId: role._id, assignToRoleName: role.name, assignToUserIds: ids });
    name = role.name;
    receivers = ids.length ? ids : staff.map((entry) => entry._id);
  } else if (type === AssignType.SUPERVISOR) {
    if (ticket.userType !== GUARD) fail(422, { assignType: "Only employee tickets can go to a site supervisor." });
    const supervisor = allPeople(db).find((entry) => entry._id === target && entry.userType === SITE_SUPERVISOR && entry.companyId === company && entry.isDeleted === 0);
    if (!supervisor) fail(422, { assignTo: "Please choose a site supervisor." });
    fields.assignToSiteSupervisorId = supervisor._id;
    name = supervisor.name;
    receivers = [supervisor._id];
  } else if (type === AssignType.SITE) {
    if (![GUARD, SITE_SUPERVISOR].includes(ticket.userType)) fail(422, { assignType: "Only employee and site supervisor tickets can go to a site." });
    const siteId = target || ticket.siteId;
    const site = allPeople(db).find((entry) => entry._id === siteId && entry.userType === SITE_MANAGEMENT && entry.companyId === company && entry.isDeleted === 0);
    if (!site) fail(422, { assignTo: "Please choose a site." });
    fields.assignToSiteManagementId = site._id;
    name = site.name;
    receivers = [site._id];
  } else fail(422, { assignType: "Please choose who gets the ticket." });
  Object.assign(ticket, fields, { assignType: type, assignmentNotes: notes, reviewStatus, ...(reviewStatus === Review.APPROVED ? { approvedAt: nowIso() } : {}) });
  history(ctx, ticket, "ASSIGNED", { name, type, specificUserName: fields.assignToUserIds.map((id) => nameOf(db, id)).join(", ") }, notes);
  notify(ctx, receivers, { notificationType: 27, ticketId: ticket._id });
}

const supportRoutes = () => {
  widen(commsRoutes, "GET", "/support/list-ticket", (ctx) => {
    const { data, meta } = paging(ctx.query, filteredTickets(ctx));
    return { message: "support.Ticket_list_found", data: data.map((ticket) => ticketRow(ctx.db, ticket, ctx.user)), meta };
  });
  widen(commsRoutes, "GET", "/support/ticket-details", (ctx) => ({
    message: "support.Ticket_details_found",
    data: ticketRow(ctx.db, ticketFor(ctx, ctx.query.id), ctx.user),
  }));
  widen(commsRoutes, "GET", "/support/chat-list", (ctx) => {
    const ticket = ticketFor(ctx, ctx.query.ticketId);
    needsChat(ctx, ticket);
    const rows = comms(ctx.db).ticketMessages.filter((message) => message.ticketId === ticket._id).sort(newest);
    const { data, meta } = paging(ctx.query, rows);
    return { data: data.map((message) => chatRow(ctx.db, message)), meta };
  });
  widen(commsRoutes, "POST", "/support/send-message", (ctx) => {
    const { db, user, body } = ctx;
    const ticket = ticketFor(ctx, body.ticketId);
    const text = String(body.message ?? "").trim();
    const media = Array.isArray(body.mediaMessage) ? body.mediaMessage.map(String).filter(Boolean) : [];
    if (!text && media.length === 0) fail(422, { message: ctx.t("support.message_required") });
    if (text.length > 2000) fail(422, { message: "Message cannot exceed 2000 characters." });
    if (ticket.status === Ticket.CLOSE) fail(400, ctx.t("support.ticket_already_closed"));
    if (MANAGED_TYPES.includes(ticket.userType)) {
      needsChat(ctx, ticket, KEY.send);
      if (user.userType === COMPANY && handedOver(ticket)) fail(403, ctx.t("support.company_cannot_chat_while_assigned"));
      if (user.userType === SITE_MANAGEMENT && ticket.userId !== user._id && ticket.assignToSiteManagementId !== user._id) fail(403, ctx.t("support.not_allowed"));
    }
    const message = { _id: newId(), ticketId: ticket._id, senderId: user._id, message: text, mediaMessage: media, msgType: Number(body.msgType) || 1, createdAt: nowIso() };
    comms(db).ticketMessages.push(message);
    if (ticket.status === Ticket.OPEN && ticket.userId !== user._id) ticket.status = Ticket.RESPONSE;
    const row = chatRow(db, message);
    live(ctx.state).toRoom(ticket._id, "supportSendMessage", { ticketObj: { ...row, ticketId: ticket._id } });
    if (ticket.userId !== user._id) notify(ctx, [ticket.userId], { notificationType: 11, ticketId: ticket._id });
    return { message: "support.Message_sent", data: row };
  });
  widen(commsRoutes, "DELETE", "/support/close-ticket", (ctx) => {
    const { user } = ctx;
    const ticket = ticketFor(ctx, ctx.query.ticketId);
    if (ticket.status === Ticket.CLOSE) fail(400, ctx.t("support.ticket_already_closed"));
    if (!MANAGED_TYPES.includes(ticket.userType)) fail(403, ctx.t("support.not_allowed"));
    if (user.userType === COMPANY_ROLE) needs(ctx, KEY.list, KEY.chat, KEY.close);
    if (user.userType === COMPANY && handedOver(ticket)) fail(403, ctx.t("support.company_cannot_chat_while_assigned"));
    if (user.userType === SITE_MANAGEMENT && ticket.assignToSiteManagementId !== user._id) fail(403, ctx.t("support.not_allowed"));
    ticket.status = Ticket.CLOSE;
    history(ctx, ticket, "CLOSED");
    live(ctx.state).toRoom(ticket._id, "closeTicket", { ticketId: ticket._id });
    notify(ctx, [ticket.userId], { notificationType: 12, ticketId: ticket._id });
    return { message: "support.Ticket_closed" };
  });
  widen(
    commsRoutes,
    "POST",
    "/support/assign-ticket",
    (ctx) => {
      const ticket = ticketFor(ctx, ctx.body.ticketId);
      if (!canApprove(ticket, ctx.user) || ticket.reviewStatus !== Review.ESCALATED) fail(400, ctx.t("support.cannot_assign"));
      giveTicket(ctx, ticket, Review.ESCALATED);
      return { message: "support.Ticket_assigned" };
    },
    COMPANY_SIDE,
  );
  widen(commsRoutes, "GET", "/support/escalation-history", (ctx) => {
    const ticket = ticketFor(ctx, ctx.query.ticketId);
    const rows = comms(ctx.db)
      .ticketHistory.filter((row) => row.ticketId === ticket._id)
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
      .map((row) => ({ ...row, actionBy: row.actionBy?.name ? row.actionBy : (ref(ctx.db, row.actionBy?._id) ?? row.actionBy) }));
    return { data: rows };
  });
  widenPrefix(commsRoutes, "/support/export-ticket", (ctx) => {
    if (ctx.user.userType === COMPANY_ROLE) needs(ctx, KEY.list);
    const rows = filteredTickets(ctx);
    return exportFile(ctx, "support-tickets", "Ticket,Subject,Raised by,Status,Review,Created", rows.map((ticket) => [ticket.ticketNo, ticket.subject, nameOf(ctx.db, ticket.userId), ticket.status, ticket.reviewStatus, ticket.createdAt]));
  });
  // Roles that may handle support tickets (module=support); other modules keep the C5 answer.
  const opsRoles = take(opsRoutes, "GET", "/common/roles-list").handler;
  widen(opsRoutes, "GET", "/common/roles-list", (ctx) => {
    if (ctx.query.module !== "support") return opsRoles(ctx);
    const company = companyOf(ctx.user);
    const rows = ctx.db.roles.filter((role) => role.companyId === company && role.status === 1 && role.permissions.includes(KEY.list));
    return { message: "common.roles_found", data: rows.map((role) => ({ _id: role._id, roleName: role.name })) };
  }, COMPANY_SIDE);
};

/* SOS ----------------------------------------------------------------------------------------- */

function sosFor(ctx, id) {
  const row = visibleCompanySos(ctx.db, ctx.user).find((entry) => entry._id === String(id ?? ""));
  if (!row) fail(404, ctx.t("sos.not_found"));
  return row;
}

function sosRows(ctx) {
  if (ctx.user.userType === COMPANY_ROLE) needs(ctx, "sos_list");
  return visibleCompanySos(ctx.db, ctx.user)
    .filter((row) => inDays(row.createdAt, ctx.query.startDate, ctx.query.endDate))
    .sort(newest);
}

const sosRoutes = () => {
  widen(commsRoutes, "GET", "/sos/history", (ctx) => {
    const { data, meta } = paging(ctx.query, sosRows(ctx));
    return { message: "sos.history_found", data, meta };
  });
  widenPrefix(commsRoutes, "/sos/details/", (ctx) => {
    if (ctx.user.userType === COMPANY_ROLE) needs(ctx, "sos_list");
    return { message: "sos.details_found", data: sosFor(ctx, ctx.path.slice("/sos/details/".length)) };
  });
  widen(commsRoutes, "POST", "/sos/response", (ctx) => {
    const { db, user, body } = ctx;
    const message = String(body.message ?? "").trim();
    if (message.length < 2 || message.length > 255) fail(422, { message: "Message must be between 2 and 255 characters." });
    const sos = sosFor(ctx, body.sosId);
    if (sos.userId === user._id) fail(403, ctx.t("sos.cannot_reply_own"));
    const reply = { _id: newId(), userId: user._id, message, createdAt: nowIso(), user: { _id: user._id, name: user.name } };
    sos.responses.push(reply);
    const receivers = [...sosReceivers(db, sos.companyId, sos.siteManagementId), sos.userId].filter((id) => id !== user._id);
    for (const id of receivers) live(ctx.state).toUser(id, "sosAlert", { type: "reply", data: { sosId: sos._id, reply } });
    notify(ctx, receivers, { notificationType: 18, sosId: sos._id });
    return { message: "sos.response_added", data: reply };
  });
  widenPrefix(commsRoutes, "/sos/export", (ctx) => {
    const rows = sosRows(ctx);
    return exportFile(ctx, "sos-alerts", "When,Sender,Site,Message,Address", rows.map((row) => [row.createdAt, row.sender?.name, row.siteManagement?.name, row.message, row.address?.fullAddress]));
  });
};

/* Notifications ------------------------------------------------------------------------------- */

const notificationText = {
  1: (n) => `New SOS alert from ${n.senderName}.`,
  18: (n) => `${n.senderName} replied to an SOS alert.`,
  10: (n) => `New support ticket: ${n.subject}.`,
  11: (n) => `New reply on the ticket ${n.subject}.`,
  12: (n) => `The ticket ${n.subject} was closed.`,
  27: (n) => `The ticket ${n.subject} was given to you.`,
  28: (n) => `The ticket ${n.subject} came back to the company.`,
  47: () => "A new announcement was published.",
  48: (n) => n.contents?.en?.title ?? "New notification.",
};

function notificationRow(db, row) {
  const data = comms(db);
  const sender = ref(db, row.senderId);
  const ticket = row.ticketId ? (data.tickets.find((entry) => entry._id === row.ticketId) ?? db.supportTickets?.find((entry) => entry._id === row.ticketId)) : null;
  const sos = row.sosId ? (data.sos.find((entry) => entry._id === row.sosId) ?? db.sosAlerts?.find((entry) => entry._id === row.sosId)) : null;
  const words = { senderName: sender?.name ?? sos?.sender?.name ?? "Someone", subject: ticket?.subject ?? "", contents: row.contents };
  return {
    _id: row._id,
    notificationType: row.notificationType,
    message: (notificationText[row.notificationType] ?? (() => "You have a new update."))(words),
    contents: row.contents,
    isRead: row.isRead,
    createdAt: row.createdAt,
    sender: sender ? { _id: sender._id, name: sender.name, profileImage: sender.profileImage } : null,
    ticketId: row.ticketId,
    sosId: row.sosId,
    supportTicketDetails: ticket ? { _id: ticket._id, subject: ticket.subject, ticketNo: ticket.ticketNo, status: ticket.status } : null,
    sosDetails: sos ? { _id: sos._id, message: sos.message } : null,
  };
}

const notificationRoutes = () => {
  widen(commsRoutes, "GET", "/notification/list", (ctx) => {
    let rows = ctx.db.notifications.filter((row) => row.receiverId === ctx.user._id && row.isDeleted === 0);
    if (ctx.query.notificationType) rows = rows.filter((row) => row.notificationType === Number(ctx.query.notificationType));
    const { data, meta } = paging(ctx.query, [...rows].sort(newest));
    return { message: "notification.list_found", data: data.map((row) => notificationRow(ctx.db, row)), meta };
  });
};

/* News and announcements ---------------------------------------------------------------------- */

const POSTS = {
  news: {
    table: "news",
    list: "/news/get-news",
    save: "/news/add-update-news",
    remove: "/news/delete-news",
    status: "/news/news-status",
    idParam: "newsId",
    keys: { list: "news_create_list", add: "add_news", edit: "edit_news", remove: "delete_news", status: "status_news" },
    event: "newsUpdate",
    allLanguages: false,
    m: { created: "news.News_created", updated: "news.News_updated", deleted: "news.News_deleted", activated: "news.News_activated", deactivated: "news.News_deactivated", notFound: "news.News_not_found", invalid: "news.Invalid_news_id", required: "news.Title_and_description_are_required" },
  },
  announcements: {
    table: "announcements",
    list: "/announcements/get-announcements",
    save: "/announcements/add-update-announcement",
    remove: "/announcements/delete-announcement",
    status: "/announcements/announcement-status",
    idParam: "announcementId",
    keys: { list: "announcement_create_list", add: "add_announcement", edit: "edit_announcement", remove: "delete_announcement", status: "status_announcement" },
    event: "announcementUpdate",
    allLanguages: true,
    m: {
      created: "announcement.Announcement_created",
      updated: "announcement.Announcement_updated",
      deleted: "announcement.Announcement_deleted",
      activated: "announcement.Announcement_activated",
      deactivated: "announcement.Announcement_deactivated",
      notFound: "announcement.Announcement_not_found",
      invalid: "announcement.Invalid_announcement_id",
      required: "announcement.Title_and_description_are_required",
    },
  },
};

const roleNames = (db) => Object.fromEntries((db.roleTemplates ?? []).map((role) => [role.roleCode, role.defaultName]));

function postRow(db, row) {
  const names = roleNames(db);
  const creator = ref(db, row.createdBy);
  return {
    _id: row._id,
    title: row.title,
    description: row.description,
    targetType: row.targetType,
    targetOwner: row.targetOwner,
    roleCodes: [5, 6, 8].includes(row.targetType) ? [] : (row.roleCodes ?? []).map((code) => names[code] ?? code),
    roleIds: [],
    status: row.status,
    createdBy: creator ? { _id: creator._id, name: creator.name, email: creator.email, userType: creator.userType } : null,
    createdByType: row.createdByType ?? 1,
    companyId: row.companyId ?? null,
    document: row.document ?? [],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The role template code of a staff member's role (Role.roleCode). */
const roleCodeOf = (db, user) => db.roles.find((entry) => entry._id === user.roleId)?.roleCode ?? "";

/** getNews `type=assigned`: Admin's items and the company's own that are meant for this person. */
function assignedTo(db, user, row) {
  if (row.status !== 1 || row.isDeleted !== 0) return false;
  const fromAdmin = !row.companyId;
  if (!fromAdmin && row.companyId !== companyOf(user)) return false;
  if (user.userType === COMPANY) return row.targetType === COMPANY && row.targetOwner === true;
  if ([GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR].includes(user.userType)) return row.targetType === user.userType;
  const code = roleCodeOf(db, user).toLowerCase();
  return row.targetType === COMPANY && (row.roleCodes ?? []).some((entry) => entry.toLowerCase() === "all" || (code && entry.toLowerCase() === code));
}

/** The company's people an item reaches (announcements notify them; site management gets no push). */
function postReceivers(db, company, row) {
  const people = allPeople(db).filter((entry) => entry.isDeleted === 0 && entry.isActive === 1 && entry.companyId === company);
  if (row.targetType === COMPANY) {
    const codes = (row.roleCodes ?? []).map((code) => code.toLowerCase());
    return people.filter((entry) => entry.userType === COMPANY_ROLE && (codes.includes("all") || codes.includes(roleCodeOf(db, entry).toLowerCase())));
  }
  return people.filter((entry) => entry.userType === row.targetType);
}

function postRoutes(kind) {
  const config = POSTS[kind];
  const mine = (ctx) => comms(ctx.db)[config.table].filter((row) => row.companyId === companyOf(ctx.user) && row.isDeleted === 0);
  const find = (ctx) => {
    const id = String(ctx.query[config.idParam] ?? "");
    if (!OBJECT_ID.test(id)) fail(400, ctx.t(config.m.invalid));
    const row = mine(ctx).find((entry) => entry._id === id);
    if (!row) fail(404, ctx.t(config.m.notFound));
    return row;
  };
  const changed = (ctx, row, action) => {
    for (const person of postReceivers(ctx.db, companyOf(ctx.user), row)) live(ctx.state).toUser(person._id, config.event, { action, [kind === "news" ? "news" : "announcement"]: postRow(ctx.db, row) });
  };

  widen(contentRoutes, "GET", config.list, (ctx) => {
    const { db, user, query } = ctx;
    const type = String(query.type ?? "created");
    const search = String(query.search ?? "").trim();
    const regex = search ? pattern(search) : null;
    const status = String(query.status ?? "all").trim();
    const visibleTo = query.visibleTo ? Number(query.visibleTo) : undefined;
    let rows;
    if (type === "assigned") rows = [...(db[config.table] ?? []), ...comms(db)[config.table]].filter((row) => assignedTo(db, user, row));
    else {
      if (user.userType === COMPANY_ROLE) needs(ctx, config.keys.list);
      rows = mine(ctx);
    }
    rows = rows
      .filter((row) => !regex || regex.test(row.title?.en ?? "") || regex.test(row.description?.en ?? ""))
      .filter((row) => status === "all" || status === "" || String(row.status) === status)
      .filter((row) => visibleTo === undefined || row.targetType === visibleTo)
      .sort(newest);
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const totalPages = Math.ceil(rows.length / limit);
    return {
      message: "news.News_retrieved",
      data: rows.slice((page - 1) * limit, page * limit).map((row) => postRow(db, row)),
      meta: { total: rows.length, page, limit, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 },
    };
  }, COMPANY_TYPES);

  widen(contentRoutes, "POST", config.save, (ctx) => {
    const { body, user } = ctx;
    needs(ctx, config.keys.list, body._id ? config.keys.edit : config.keys.add);
    // A company never sends to company owners: targetOwner is for Admin.
    ctx.body = { ...body, targetOwner: false };
    validatePost(ctx);
    const title = body.title ?? {};
    const description = body.description ?? {};
    if (config.allLanguages) {
      for (const lang of LANGS) if (!String(title[lang] ?? "").trim() || !String(description[lang] ?? "").trim()) fail(400, ctx.t(config.m.required));
    } else if (!String(title.en ?? "").trim() || !String(description.en ?? "").trim()) fail(400, ctx.t(config.m.required));
    const targetType = Number(body.targetType);
    const roleCodes = targetType === COMPANY && Array.isArray(body.roleCodes) ? body.roleCodes.filter((code) => typeof code === "string" && code.trim()) : [];
    const documents = toDocuments(body.document ?? body.documents);
    const now = nowIso();
    const texts = { title: Object.fromEntries(LANGS.map((lang) => [lang, String(title[lang] ?? "")])), description: Object.fromEntries(LANGS.map((lang) => [lang, String(description[lang] ?? "")])) };
    if (body._id) {
      ctx.query = { [config.idParam]: String(body._id) };
      const row = find(ctx);
      Object.assign(row, texts, { roleCodes: row.targetType === COMPANY ? roleCodes : [], updatedAt: now });
      if (documents) row.document = documents;
      changed(ctx, row, "updated");
      return { message: config.m.updated, data: postRow(ctx.db, row) };
    }
    const row = { _id: newId(), companyId: companyOf(user), ...texts, targetType, targetOwner: false, roleCodes, status: 1, createdBy: user._id, createdByType: user.userType, document: documents ?? [], isDeleted: 0, createdAt: now, updatedAt: now };
    comms(ctx.db)[config.table].push(row);
    changed(ctx, row, "created");
    if (kind === "announcements" && targetType !== SITE_MANAGEMENT) notify(ctx, postReceivers(ctx.db, companyOf(user), row).map((entry) => entry._id), { notificationType: 47 });
    return { message: config.m.created, data: postRow(ctx.db, row) };
  }, COMPANY_SIDE);

  widen(contentRoutes, "DELETE", config.remove, (ctx) => {
    needs(ctx, config.keys.list, config.keys.remove);
    const row = find(ctx);
    row.isDeleted = 1;
    changed(ctx, row, "deleted");
    return { message: config.m.deleted };
  }, COMPANY_SIDE);

  widen(contentRoutes, "PATCH", config.status, (ctx) => {
    needs(ctx, config.keys.list, config.keys.status);
    const row = find(ctx);
    row.status = row.status === 1 ? 2 : 1;
    changed(ctx, row, "status");
    return { message: row.status === 1 ? config.m.activated : config.m.deactivated, data: postRow(ctx.db, row) };
  }, COMPANY_SIDE);
}

/* Send notification and email ----------------------------------------------------------------- */

/** resolveRoleRecipients / resolveSiteRecipients / resolveGuardRecipients for a company sender. */
function sendRecipients(ctx) {
  const { db, body, user } = ctx;
  const company = companyOf(user);
  const people = allPeople(db).filter((entry) => entry.isDeleted === 0 && entry.isActive === 1 && entry.companyId === company && entry._id !== user._id);
  const ids = (value) => (Array.isArray(value) ? value.map(String).filter((id) => OBJECT_ID.test(id)) : []);
  if (body.targetType === "company") {
    const codes = (Array.isArray(body.roleIds) ? body.roleIds : []).map((code) => String(code).toLowerCase());
    return people.filter((entry) => entry.userType === COMPANY_ROLE && codes.includes(roleCodeOf(db, entry).toLowerCase()));
  }
  if (body.targetType === "site_management" || body.targetType === "site_supervisor") {
    const wanted = ids(body.siteIds);
    if (wanted.length === 0) fail(422, { siteIds: "Choose at least one." });
    const type = body.targetType === "site_management" ? SITE_MANAGEMENT : SITE_SUPERVISOR;
    return people.filter((entry) => entry.userType === type && wanted.includes(entry._id));
  }
  const wanted = ids(body.guardIds);
  if (wanted.length === 0) fail(422, { guardIds: "Choose at least one employee." });
  return people.filter((entry) => entry.userType === GUARD && wanted.includes(entry._id));
}

function sentTargets(db, body, recipients) {
  if (body.targetType === "company") {
    const names = roleNames(db);
    return (body.roleIds ?? []).map((code) => ({ id: code, name: names[code] ?? code }));
  }
  return recipients.map((entry) => ({ id: entry._id, name: entry.email || entry.name }));
}

function sentList(ctx, rows, head) {
  const { query } = ctx;
  const search = String(query.search ?? "").trim();
  const regex = search ? pattern(search) : null;
  const target = String(query.targetType ?? query.visibleTo ?? "").trim().toLowerCase();
  const list = rows
    .filter((row) => row.senderId === ctx.user._id)
    .filter((row) => !["company", "site_management", "site_supervisor", "guard"].includes(target) || row.targetType === target)
    .filter((row) => inDays(row.createdAt, query.fromDate, query.toDate))
    .filter((row) => !regex || regex.test(String(row.contents?.en?.[head] ?? "")) || regex.test(String(row.contents?.en?.description ?? "")))
    .sort(newest);
  return paging({ page: query.page || "1", limit: query.limit || "10" }, list);
}

const sendRoutes = () => {
  widen(contentRoutes, "GET", "/send-notification/roles", (ctx) => {
    needsAny(ctx, "company_send_notification_list", "company_send_notification_add", "company_send_email_list", "company_send_email_add");
    return { message: "send_notification.Roles_fetched", data: (ctx.db.roleTemplates ?? []).map((role) => ({ _id: role.roleCode, roleName: role.defaultName, roleCode: role.roleCode })) };
  }, COMPANY_SIDE);

  widen(contentRoutes, "POST", "/send-notification/send", (ctx) => {
    needs(ctx, "company_send_notification_add");
    ctx.body = { ...ctx.body, targetOwner: false };
    validateSend(ctx, { head: "title", headMin: 5, headMax: 100, bodyMin: 10, bodyMax: 500, plain: false });
    const recipients = sendRecipients(ctx);
    if (recipients.length === 0) fail(400, ctx.t("send_notification.No_recipients"));
    const row = {
      _id: newId(),
      companyId: companyOf(ctx.user),
      senderId: ctx.user._id,
      contents: ctx.body.contents,
      targetType: ctx.body.targetType,
      targetOwner: false,
      selectedTargets: sentTargets(ctx.db, ctx.body, recipients),
      recipientIds: recipients.map((entry) => entry._id),
      createdAt: nowIso(),
    };
    comms(ctx.db).sentNotifications.push(row);
    notify(ctx, row.recipientIds, { notificationType: 48, contents: row.contents });
    return { message: "send_notification.Notification_sent", data: { sentCount: recipients.length, notificationId: row._id } };
  }, COMPANY_SIDE);

  widen(contentRoutes, "POST", "/send-notification/resend", (ctx) => {
    needs(ctx, "company_send_notification_add");
    const original = comms(ctx.db).sentNotifications.find((row) => row._id === String(ctx.body.notificationId ?? "") && row.senderId === ctx.user._id);
    if (!original) fail(404, ctx.t("send_notification.Notification_not_found"));
    const row = { ...structuredClone(original), _id: newId(), createdAt: nowIso() };
    comms(ctx.db).sentNotifications.push(row);
    notify(ctx, row.recipientIds, { notificationType: 48, contents: row.contents });
    return { message: "send_notification.Notification_resent", data: { sentCount: row.recipientIds.length, notificationId: row._id } };
  }, COMPANY_SIDE);

  widen(contentRoutes, "GET", "/send-notification/list", (ctx) => {
    needs(ctx, "company_send_notification_list");
    const { data, meta } = sentList(ctx, comms(ctx.db).sentNotifications, "title");
    return {
      message: "send_notification.List_fetched",
      data: data.map((row) => ({
        _id: row._id,
        contents: row.contents,
        title: row.contents?.en?.title ?? "",
        description: row.contents?.en?.description ?? "",
        createdAt: row.createdAt,
        recipientCount: row.recipientIds.length,
        recipients: [],
        targetType: row.targetType,
        targetOwner: false,
        selectedTargets: row.selectedTargets,
      })),
      meta,
    };
  }, COMPANY_SIDE);

  widen(contentRoutes, "POST", "/send-email/send", async (ctx) => {
    needs(ctx, "company_send_email_add");
    ctx.body = { ...ctx.body, targetOwner: false };
    validateSend(ctx, { head: "subject", headMin: 5, headMax: 200, bodyMin: 10, bodyMax: 5000, plain: true });
    const attachments = Array.isArray(ctx.body.attachments) ? ctx.body.attachments : [];
    if (attachments.some((file) => !file?.path || !file?.fileName || String(file.fileName).length > 255)) fail(400, ctx.t("send_email.Invalid_attachment"));
    const recipients = sendRecipients(ctx);
    if (recipients.length === 0) fail(400, ctx.t("send_email.No_recipients"));
    // The backend sends one email after the other before it answers.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const skipped = recipients.filter((entry) => !entry.email).length;
    const row = {
      _id: newId(),
      companyId: companyOf(ctx.user),
      senderId: ctx.user._id,
      contents: ctx.body.contents,
      targetType: ctx.body.targetType,
      targetOwner: false,
      selectedTargets: sentTargets(ctx.db, ctx.body, recipients),
      attachments: attachments.map((file) => ({ path: file.path, fileName: file.fileName, mimeType: file.mimeType, size: file.size, thumbnail: file.thumbnail ?? "" })),
      recipientIds: recipients.map((entry) => entry._id),
      sentCount: recipients.length - skipped,
      skippedCount: skipped,
      failedCount: 0,
      createdAt: nowIso(),
    };
    comms(ctx.db).sentEmails.push(row);
    return { message: "send_email.Email_sent", data: { sentCount: row.sentCount, skippedCount: row.skippedCount, failedCount: 0, sendEmailId: row._id } };
  }, COMPANY_SIDE);

  widen(contentRoutes, "GET", "/send-email/list", (ctx) => {
    needs(ctx, "company_send_email_list");
    const { data, meta } = sentList(ctx, comms(ctx.db).sentEmails, "subject");
    return {
      message: "send_email.List_fetched",
      data: data.map((row) => ({
        _id: row._id,
        contents: row.contents,
        subject: row.contents?.en?.subject ?? "",
        description: row.contents?.en?.description ?? "",
        attachments: row.attachments,
        createdAt: row.createdAt,
        recipientCount: row.recipientIds.length,
        recipients: [],
        sentCount: row.sentCount,
        skippedCount: row.skippedCount,
        failedCount: row.failedCount,
        targetType: row.targetType,
        targetOwner: false,
        selectedTargets: row.selectedTargets,
      })),
      meta,
    };
  }, COMPANY_SIDE);

  // Company role templates (GET /role/role-templates: JwtAuth 1, 2, 3, 4), the same list.
  const templates = take(contentRoutes, "GET", "/role/role-templates");
  templates.auth = [...new Set([...templates.auth, COMPANY, COMPANY_ROLE])];
};

/* The company's app pages (cms) --------------------------------------------------------------- */

const cmsRoutes = () => {
  widen(contentRoutes, "GET", "/cms/get-cms", (ctx) => {
    needs(ctx, "company_cms_page_view");
    const row = (comms(ctx.db).cms[companyOf(ctx.user)] ?? []).find((entry) => entry.type === Number(ctx.query.type));
    if (!row) return { message: "cms.Cms_retrieved", data: {} };
    const lang = ctx.query.lang;
    if (lang && LANGS.includes(lang)) return { message: "cms.Cms_retrieved", data: { description: row.descriptions[lang]?.description ?? "" } };
    return { message: "cms.Cms_retrieved", data: row.descriptions };
  }, COMPANY_SIDE);

  widen(contentRoutes, "POST", "/cms/add-cms", (ctx) => {
    needs(ctx, "company_cms_page_view", "company_cms_update");
    const type = ctx.body.type;
    const descriptions = typeof ctx.body.descriptions === "object" && ctx.body.descriptions !== null ? ctx.body.descriptions : {};
    const errors = {};
    if (![1, 2, 3].includes(type)) errors.type = ctx.t("validation.type_invalid");
    for (const lang of LANGS) {
      const html = String(descriptions[lang] ?? "").trim();
      const text = html.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").trim();
      const image = /<img\b[^>]*\bsrc\s*=\s*["']?[^"'\s>]+/i.test(html);
      if (!text && !image) errors[`descriptions.${lang}`] = ctx.t("validation.description_required");
      else if (text.length > 5000) errors[`descriptions.${lang}`] = ctx.t("validation.cms_description_max");
    }
    if (Object.keys(errors).length > 0) fail(422, errors);
    const pages = comms(ctx.db).cms;
    const company = companyOf(ctx.user);
    pages[company] ??= [];
    let row = pages[company].find((entry) => entry.type === type);
    if (!row) {
      row = { type, descriptions: {} };
      pages[company].push(row);
    }
    row.descriptions = Object.fromEntries(LANGS.map((lang) => [lang, { description: String(descriptions[lang]).trim() }]));
    return { message: "cms.Term_and_condition_updated" };
  }, COMPANY_SIDE);
};

supportRoutes();
sosRoutes();
notificationRoutes();
postRoutes("news");
postRoutes("announcements");
sendRoutes();
cmsRoutes();

/* New paths ----------------------------------------------------------------------------------- */

const SUBJECT_LETTER = /\p{L}/u;

const routes = [
  {
    // createTicket: company owner and staff ask Admin; site management (and the app's people) ask the company.
    method: "POST",
    path: "/support/create-ticket",
    auth: [COMPANY, COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR],
    handler(ctx) {
      const { db, user, body } = ctx;
      const subject = String(body.subject ?? "").trim();
      const message = String(body.message ?? "").trim();
      const errors = {};
      if (!subject) errors.subject = "Subject is required.";
      else if (subject.length < 5 || subject.length > 100) errors.subject = "Subject must be between 5 and 100 characters.";
      else if (!SUBJECT_LETTER.test(subject)) errors.subject = "Subject must contain letters.";
      if (!message) errors.message = "Message is required.";
      else if (message.length < 5 || message.length > 500) errors.message = "Message must be between 5 and 500 characters.";
      if (Object.keys(errors).length > 0) fail(422, errors);
      const data = comms(db);
      const company = companyOf(user);
      const ticket = {
        _id: newId(),
        ticketNo: `ABS-${String(6000 + data.tickets.length)}`,
        companyId: company,
        userId: user._id,
        userType: user.userType,
        subject,
        message,
        mediaMessage: Array.isArray(body.mediaMessage) ? body.mediaMessage.map(String).slice(0, 5) : [],
        msgType: Number(body.msgType) || 1,
        status: Ticket.OPEN,
        reviewStatus: Review.PENDING,
        assignType: null,
        assignToRoleId: null,
        assignToRoleName: null,
        assignToUserIds: [],
        assignToSiteManagementId: null,
        assignToSiteSupervisorId: null,
        assignmentNotes: "",
        siteId: siteOfPerson(findPerson(db, user._id)),
        approvedAt: null,
        escalatedAt: null,
        createdAt: nowIso(),
        isDeleted: 0,
      };
      data.tickets.push(ticket);
      data.ticketMessages.push({ _id: newId(), ticketId: ticket._id, senderId: user._id, message, mediaMessage: ticket.mediaMessage, msgType: ticket.msgType, createdAt: ticket.createdAt });
      history(ctx, ticket, "TICKET_CREATED");
      if (MANAGED_TYPES.includes(user.userType)) notify(ctx, [company], { notificationType: 10, ticketId: ticket._id });
      // The backend answers with a message only (no ticket id).
      return { message: "support.Ticket_created" };
    },
  },
  {
    // approveTicket: the owner gives a waiting employee, site or supervisor ticket to someone.
    method: "POST",
    path: "/support/approve-ticket",
    auth: [COMPANY],
    handler(ctx) {
      const ticket = ticketFor(ctx, ctx.body.ticketId);
      if (!canApprove(ticket, ctx.user) || ticket.reviewStatus !== Review.PENDING) fail(400, ctx.t("support.cannot_assign"));
      giveTicket(ctx, ticket, Review.APPROVED);
      return { message: "support.Ticket_approved" };
    },
  },
  {
    // The ticket's site and the company's site supervisors, for "Give to".
    method: "GET",
    path: "/common/guard-default-site",
    auth: [COMPANY, COMPANY_ROLE],
    handler(ctx) {
      const { db, user } = ctx;
      const ticket = ticketFor(ctx, ctx.query.ticketId);
      const company = companyOf(user);
      const site = ticket.siteId ? findPerson(db, ticket.siteId) : null;
      const supervisors = allPeople(db).filter((entry) => entry.userType === SITE_SUPERVISOR && entry.companyId === company && entry.isActive === 1 && entry.isDeleted === 0);
      return {
        message: "common.users_found",
        data: {
          _id: site?._id ?? null,
          name: site?.name ?? "",
          sites: site ? [{ _id: site._id, name: site.name }] : [],
          supervisors: supervisors.map((entry) => ({ _id: entry._id, name: entry.name })),
        },
      };
    },
  },
  {
    // sendSosAlert (employees, site management, site supervisors): the company gets it live.
    method: "POST",
    path: "/sos/send-alert",
    auth: [GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR],
    handler(ctx) {
      const { db, user, body } = ctx;
      const address = String(body.address ?? "").trim();
      const country = String(body.country ?? "").trim();
      const coordinates = Array.isArray(body.coordinates) ? body.coordinates.map(Number) : [];
      const message = String(body.message ?? "").trim();
      const errors = {};
      if (address.length < 2 || address.length > 255) errors.address = "Address must be between 2 and 255 characters.";
      if (country.length < 2 || country.length > 50) errors.country = "Country must be between 2 and 50 characters.";
      if (coordinates.length !== 2 || coordinates.some((value) => !Number.isFinite(value))) errors.coordinates = "Coordinates are required.";
      if (message.length > 255) errors.message = "Message cannot exceed 255 characters.";
      if (Object.keys(errors).length > 0) fail(422, errors);
      const person = findPerson(db, user._id);
      const siteId = siteOfPerson(person);
      const site = siteId ? findPerson(db, siteId) : null;
      const company = companyOf(user);
      const createdAt = nowIso();
      const sos = {
        _id: newId(),
        companyId: company,
        siteManagementId: siteId,
        userId: user._id,
        message,
        alertTime: createdAt,
        createdAt,
        address: { fullAddress: address, country },
        location: { type: "Point", coordinates },
        sender: { _id: user._id, name: user.name, profileImage: user.profileImage ?? "", userType: user.userType, roleName: "", guardTypeTitle: "" },
        siteManagement: site ? { _id: site._id, name: site.name } : null,
        siteSupervisor: null,
        siteSupervisors: [],
        company: { _id: company, name: db.companyDetails?.[company]?.companyName ?? "" },
        responses: [],
        isDeleted: 0,
      };
      comms(db).sos.push(sos);
      const receivers = sosReceivers(db, company, siteId).filter((id) => id !== user._id);
      for (const id of receivers) live(ctx.state).toUser(id, "sosAlert", { type: "new", data: sos });
      notify(ctx, receivers, { notificationType: 1, sosId: sos._id });
      return { message: "sos.alert_sent", data: sos };
    },
  },
];

/** For the practice socket: who a company account may chat with (realtime.mjs imports lib/company-chat.mjs directly). */
export { companyContacts };

export default routes;
