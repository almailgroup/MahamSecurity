/**
 * Support tickets, SOS, notes, feedback and notifications for the admin panel (batch W5), like
 * supportChatController, sosController, noteController, feedback.controller and
 * notificationController, plus GET /common/roles-list and /common/role-users (module=support).
 * Live events go out through `state.realtime` (mock/sockets/realtime.mjs) when it is there.
 *
 * Practice-only extras: /__s3/practice/* serves sample pictures, a PDF and a voice note, and
 * POST /__mock-realtime/sos | /__mock-realtime/chat make a new SOS or chat message arrive live.
 */
import { randomBytes } from "node:crypto";

import messages from "../data/comms.mjs";
import { seal } from "../lib/envelope.mjs";
import { fail, UserType } from "../lib/helpers.mjs";
import { verifyToken } from "../lib/jwt.mjs";

const ADMINS = [UserType.ADMIN, UserType.SUB_ADMIN];
const COMPANY_TICKET_TYPES = [UserType.COMPANY, UserType.COMPANY_ROLE];
const Ticket = { CLOSE: 0, OPEN: 1, RESPONSE: 2 };
const Review = { PENDING: 0, APPROVED: 1, ESCALATED: 2 };
const LIST = "admin_support_ticket_list";
const CHAT = "admin_support_ticket_view_chat";

const newId = () => randomBytes(12).toString("hex");
const nowIso = () => new Date().toISOString();
const newest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || String(b._id).localeCompare(String(a._id));

function regex(search) {
  try {
    return new RegExp(search, "i");
  } catch (error) {
    return fail(500, `Regular expression is invalid: ${error.message}`);
  }
}

function paging(query, rows) {
  const page = Number.parseInt(query.page, 10);
  const limit = Number.parseInt(query.limit, 10);
  const data = page && limit ? rows.slice((page - 1) * limit, page * limit) : rows;
  return { data, meta: { total: rows.length, page: page || 1, limit: limit || rows.length } };
}

/** `YYYY-MM-DD` read in UTC, as the backend does for admin accounts. */
function dayBound(value, end) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""))) return null;
  return new Date(`${value}T${end ? "23:59:59.999" : "00:00:00.000"}Z`).getTime();
}

const findUser = (db, id) => db.users.find((user) => user._id === id) ?? null;
const userData = (user) =>
  user ? { _id: user._id, name: user.name, profileImage: user.profileImage ?? "", userType: user.userType, isActive: user.isActive, isDeleted: user.isDeleted } : null;

function live(state) {
  return state.realtime ?? { toUser() {}, toRoom() {}, toAdmins() {} };
}

// ---------------------------------------------------------------- support

export function visibleTickets(db, user) {
  let rows = db.supportTickets.filter((ticket) => ticket.isDeleted === 0 && COMPANY_TICKET_TYPES.includes(ticket.userType));
  if (user.userType === UserType.SUB_ADMIN) {
    rows = rows.filter(
      (ticket) =>
        ticket.reviewStatus === Review.APPROVED && (ticket.assignToRoleId === user.roleId || ticket.assignToUserIds.includes(user._id)),
    );
  }
  return rows.filter((ticket) => findUser(db, ticket.userId)?.isDeleted !== 1);
}

/** canAdminAssignCompanyTicket. */
function ownerCanAssign(ticket) {
  if (!COMPANY_TICKET_TYPES.includes(ticket.userType) || ticket.status === Ticket.CLOSE) return false;
  if (ticket.reviewStatus === Review.ESCALATED) return true;
  return ticket.reviewStatus === Review.PENDING && !ticket.assignToRoleId && ticket.assignToUserIds.length === 0;
}

function ticketRow(db, ticket, viewer) {
  return {
    userId: ticket.userId,
    ticketId: ticket._id,
    subject: ticket.subject,
    message: ticket.message,
    mediaMessage: ticket.mediaMessage,
    status: ticket.status,
    msgType: ticket.msgType,
    userType: ticket.userType,
    createdAt: ticket.createdAt,
    ticketNo: ticket.ticketNo,
    userData: userData(findUser(db, ticket.userId)),
    reviewStatus: ticket.reviewStatus,
    assignType: ticket.assignType,
    assignToRoleId: ticket.assignToRoleId,
    assignToUserIds: ticket.assignToUserIds,
    assignmentNotes: ticket.assignmentNotes,
    approvedAt: ticket.approvedAt,
    escalatedAt: ticket.escalatedAt,
    assignToRoleData: { roleName: ticket.assignToRoleName ?? undefined },
    assignedTo: ticket.assignToRoleName ?? "",
    canApprove: viewer.userType === UserType.ADMIN ? ownerCanAssign(ticket) : false,
  };
}

function ticketFor(ctx, id) {
  const ticket = visibleTickets(ctx.db, ctx.user).find((row) => row._id === String(id ?? ""));
  if (!ticket) fail(404, ctx.t("support.Ticket_not_found"));
  return ticket;
}

function chatRow(db, message) {
  const sender = findUser(db, message.senderId);
  return {
    _id: message._id,
    ticketId: message.ticketId,
    message: message.message,
    mediaMessage: message.mediaMessage,
    msgType: message.msgType,
    createdAt: message.createdAt,
    senderId: message.senderId,
    name: sender?.name ?? "",
    userData: sender ? { _id: sender._id, name: sender.name, profileImage: sender.profileImage ?? "", userType: sender.userType } : null,
  };
}

// ---------------------------------------------------------------- notifications

const notificationText = {
  1: (n) => `New SOS alert from ${n.senderName}.`,
  18: (n) => `${n.senderName} replied to an SOS alert.`,
  10: (n) => `New support ticket: ${n.subject}.`,
  11: (n) => `New reply on the ticket ${n.subject}.`,
  12: (n) => `The ticket ${n.subject} was closed.`,
  27: (n) => `The ticket ${n.subject} was assigned to your team.`,
  28: (n) => `The ticket ${n.subject} was escalated.`,
  29: (n) => `Reminder: the ticket ${n.subject} is waiting for a reply.`,
  37: (n) => `${n.senderName} asked to delete their account.`,
  38: () => "An account delete request was approved.",
  39: () => "An account delete request was rejected.",
  47: () => "A new announcement was published.",
  48: (n) => n.contents?.en?.title ?? "New notification.",
  49: () => "A policy was updated.",
};

function notificationRow(db, row) {
  const sender = findUser(db, row.senderId);
  const ticket = row.ticketId ? db.supportTickets.find((entry) => entry._id === row.ticketId) : null;
  const sos = row.sosId ? db.sosAlerts.find((entry) => entry._id === row.sosId) : null;
  const words = { senderName: sender?.name ?? sos?.sender?.name ?? "Someone", subject: ticket?.subject ?? "", contents: row.contents };
  return {
    _id: row._id,
    notificationType: row.notificationType,
    message: (notificationText[row.notificationType] ?? (() => "You have a new update."))(words),
    contents: row.contents,
    isRead: row.isRead,
    createdAt: row.createdAt,
    sender: sender ? { _id: sender._id, name: sender.name, profileImage: sender.profileImage ?? "" } : null,
    ticketId: row.ticketId,
    sosId: row.sosId,
    supportTicketDetails: ticket ? { _id: ticket._id, subject: ticket.subject, ticketNo: ticket.ticketNo, status: ticket.status } : null,
    sosDetails: sos ? { _id: sos._id, message: sos.message } : null,
  };
}

/** The bell follows the unread count, like the backend's notificationCount + socket events. */
function bellChanged(ctx, userId, event) {
  const db = ctx.db ?? ctx.state.db;
  const count = db.notifications.filter((row) => row.receiverId === userId && row.isDeleted === 0 && !row.isRead).length;
  const user = findUser(db, userId);
  if (user) user.notificationCount = count;
  live(ctx.state).toUser(userId, "notification", event);
  live(ctx.state).toUser(userId, "notificationCount", { count });
}

function notify(ctx, receiverIds, fields) {
  for (const receiverId of receiverIds) {
    const row = { _id: newId(), ticketId: null, sosId: null, contents: null, isDeleted: 0, isRead: false, createdAt: nowIso(), receiverId, ...fields };
    ctx.state.db.notifications.push(row);
    bellChanged(ctx, receiverId, { type: "new", data: notificationRow(ctx.state.db, row) });
  }
}

const adminIds = (db) =>
  db.users.filter((user) => ADMINS.includes(user.userType) && user.isDeleted === 0 && user.isActive === 1).map((user) => user._id);

// ---------------------------------------------------------------- notes

function noteRow(db, note) {
  const writer = findUser(db, note.createdBy) ?? db.sites?.find((site) => site._id === note.createdBy) ?? db.guards?.find((guard) => guard._id === note.createdBy);
  const name = writer?.name ?? "";
  return {
    _id: note._id,
    title: note.title,
    description: note.description,
    date: note.date,
    createdBy: { _id: note.createdBy, name, companyName: note.companyName, userType: note.createdByType },
    createdByType: note.createdByType,
    document: note.document,
    siteName: note.siteName,
    companyName: note.companyName,
    createdByName: name,
    guardName: note.createdByType === UserType.GUARD ? name : "",
    adminName: ADMINS.includes(note.createdByType) ? name : "",
    createdAt: note.createdAt,
  };
}

// ---------------------------------------------------------------- prefix-route helpers (raw responses)

function texts(lang) {
  return { ...messages.messages.en, ...(lang === "ar" ? messages.messages.ar : {}) };
}

/** The same checks as the router's `authenticate`, for routes that answer with a file or a dynamic path. */
function authorize({ req, res, state, env, sendJson }, types, permissions = []) {
  const header = String(req.headers.authorization ?? "");
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const payload = token ? verifyToken(token, env.MOCK_JWT_ACCESS_SECRET) : null;
  const sessions = payload?.id ? (state.sessions.get(payload.id) ?? []) : [];
  if (!payload?.id || !sessions.some((entry) => entry.accessToken === token)) {
    state.stats.unauthorized += 1;
    sendJson(res, 401, { error: "Invalid token." });
    return null;
  }
  const user = state.db.users.find((entry) => entry._id === payload.id && entry.isDeleted === 0 && entry.isActive === 1);
  if (!user || !types.includes(user.userType)) {
    sendJson(res, 406, { error: "Access denied." });
    return null;
  }
  if (user.userType === UserType.SUB_ADMIN && permissions.length) {
    const role = state.db.roles.find((entry) => entry._id === user.roleId);
    if (!role || !permissions.every((name) => role.permissions.includes(name))) {
      sendJson(res, 406, { error: "You do not have permission to access this module." });
      return null;
    }
  }
  return user;
}

function answer({ req, res, env, sendJson }, status, payload) {
  const plain = req.headers.env === "test";
  sendJson(res, status, plain ? payload : seal(payload, env.MAHAM_RESPONSE_KEY, env.MAHAM_RESPONSE_IV));
}

/** A small file the browser can save: CSV for Excel, a one-page PDF for PDF. */
function sendExport(res, name, format, lines) {
  const body =
    format === 2
      ? pdfBytes(lines.slice(0, 30).join(" | "))
      : Buffer.from(`﻿${lines.join("\r\n")}`, "utf8");
  res.writeHead(200, {
    "Content-Type": format === 2 ? "application/pdf" : "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${name}.${format === 2 ? "pdf" : "csv"}"`,
    "Content-Length": body.length,
  });
  res.end(body);
}

export function pdfBytes(text) {
  const safe = text.replace(/[^\x20-\x7e]/g, "?").replace(/[()\\]/g, "").slice(0, 400);
  const stream = `BT /F1 10 Tf 40 800 Td (${safe}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((object, index) => {
    offsets.push(out.length);
    out += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

/** A half-second quiet WAV for the practice voice note. */
function wavBytes() {
  const rate = 8000;
  const samples = rate / 2;
  const buffer = Buffer.alloc(44 + samples);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate, 28);
  buffer.writeUInt16LE(1, 32);
  buffer.writeUInt16LE(8, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples, 40);
  buffer.fill(128, 44);
  return buffer;
}

function practiceSvg(n) {
  const colours = ["#1f6f8b", "#99582a", "#3a5a40", "#6d597a"];
  const colour = colours[n % colours.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><rect width="640" height="420" fill="${colour}"/><rect x="40" y="40" width="560" height="340" rx="16" fill="#ffffff" fill-opacity="0.18"/><circle cx="160" cy="150" r="48" fill="#ffffff" fill-opacity="0.85"/><path d="M60 360 250 200 380 300 460 240 600 360z" fill="#ffffff" fill-opacity="0.7"/><text x="320" y="395" font-family="Arial" font-size="22" fill="#ffffff" text-anchor="middle">Practice picture ${n}</text></svg>`;
}

function servePractice({ res, url, method }) {
  const name = decodeURIComponent(url.pathname.slice("/__s3/practice/".length)).replace(/^thumbnail\//, "");
  if (method !== "GET" && method !== "HEAD") {
    res.writeHead(405, { "Access-Control-Allow-Origin": "*" });
    return res.end();
  }
  let body;
  let type;
  if (name.endsWith(".pdf")) [body, type] = [pdfBytes("Maham practice document"), "application/pdf"];
  else if (name.endsWith(".wav")) [body, type] = [wavBytes(), "audio/wav"];
  else [body, type] = [Buffer.from(practiceSvg(Number(/(\d+)/.exec(name)?.[1] ?? 1))), "image/svg+xml"];
  res.writeHead(200, { "Content-Type": type, "Content-Length": body.length, "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
  res.end(method === "HEAD" ? undefined : body);
}

// ---------------------------------------------------------------- routes

const supportPermission = (...extra) => ({ [UserType.SUB_ADMIN]: [LIST, ...extra] });

const routes = [
  { prefix: "/__s3/practice/", handler: servePractice },

  {
    method: "GET",
    path: "/support/list-ticket",
    auth: ADMINS,
    permissions: supportPermission(),
    handler(ctx) {
      const { db, user, query } = ctx;
      let rows = visibleTickets(db, user);
      if (query.userType) {
        const types = String(query.userType).split(",").map(Number);
        rows = rows.filter((ticket) => types.includes(ticket.userType));
      }
      if (query.status !== undefined && query.status !== "") rows = rows.filter((ticket) => ticket.status === Number(query.status));
      if (query.reviewStatus !== undefined && query.reviewStatus !== "") rows = rows.filter((ticket) => ticket.reviewStatus === Number(query.reviewStatus));
      const from = dayBound(query.fromDate, false);
      const to = dayBound(query.toDate, true);
      if (from !== null) rows = rows.filter((ticket) => Date.parse(ticket.createdAt) >= from);
      if (to !== null) rows = rows.filter((ticket) => Date.parse(ticket.createdAt) <= to);
      const search = String(query.search ?? "");
      if (search) {
        const pattern = regex(search);
        rows = rows.filter(
          (ticket) => pattern.test(ticket.subject) || pattern.test(ticket.message) || pattern.test(ticket.ticketNo) || pattern.test(findUser(db, ticket.userId)?.name ?? ""),
        );
      }
      const order = { [Ticket.OPEN]: 0, [Ticket.RESPONSE]: 1, [Ticket.CLOSE]: 2 };
      rows = [...rows].sort((a, b) => order[a.status] - order[b.status] || newest(a, b));
      const { data, meta } = paging(query, rows);
      return { message: "support.Ticket_list_found", data: data.map((ticket) => ticketRow(db, ticket, user)), meta };
    },
  },
  {
    method: "GET",
    path: "/support/ticket-details",
    auth: ADMINS,
    permissions: supportPermission(),
    handler(ctx) {
      return { message: "support.Ticket_details_found", data: ticketRow(ctx.db, ticketFor(ctx, ctx.query.id), ctx.user) };
    },
  },
  {
    method: "GET",
    path: "/support/chat-list",
    auth: ADMINS,
    permissions: supportPermission(CHAT),
    handler(ctx) {
      const ticket = ticketFor(ctx, ctx.query.ticketId);
      const rows = ctx.db.supportMessages.filter((message) => message.ticketId === ticket._id).sort(newest);
      const { data, meta } = paging(ctx.query, rows);
      return { data: data.map((message) => chatRow(ctx.db, message)), meta };
    },
  },
  {
    method: "POST",
    path: "/support/send-message",
    auth: ADMINS,
    permissions: supportPermission(CHAT, "admin_support_ticket_send_message"),
    handler(ctx) {
      const { db, user, body } = ctx;
      const ticket = ticketFor(ctx, body.ticketId);
      const text = String(body.message ?? "").trim();
      const media = Array.isArray(body.mediaMessage) ? body.mediaMessage.map(String).filter(Boolean) : [];
      if (!text && media.length === 0) fail(422, { message: ctx.t("support.message_required") });
      if (text.length > 2000) fail(422, { message: "Message cannot exceed 2000 characters." });
      if (ticket.status === Ticket.CLOSE) fail(400, ctx.t("support.ticket_already_closed"));
      if (user.userType === UserType.ADMIN && ticket.reviewStatus === Review.APPROVED) fail(403, ctx.t("support.admin_cannot_chat_while_assigned"));
      const message = {
        _id: newId(),
        ticketId: ticket._id,
        senderId: user._id,
        message: text,
        mediaMessage: media,
        msgType: Number(body.msgType) || 1,
        createdAt: nowIso(),
      };
      db.supportMessages.push(message);
      if (ticket.status === Ticket.OPEN) ticket.status = Ticket.RESPONSE;
      const row = chatRow(db, message);
      live(ctx.state).toRoom(ticket._id, "supportSendMessage", { ticketObj: { ...row, ticketId: ticket._id } });
      return { message: "support.Message_sent", data: row };
    },
  },
  {
    method: "DELETE",
    path: "/support/close-ticket",
    auth: ADMINS,
    permissions: supportPermission(CHAT, "admin_support_ticket_close"),
    handler(ctx) {
      const ticket = ticketFor(ctx, ctx.query.ticketId);
      if (ticket.status === Ticket.CLOSE) fail(400, ctx.t("support.ticket_already_closed"));
      ticket.status = Ticket.CLOSE;
      ctx.db.supportHistory.push({ _id: newId(), ticketId: ticket._id, action: "CLOSED", actionBy: userData(ctx.user), actionAssign: null, notes: "", createdAt: nowIso() });
      live(ctx.state).toRoom(ticket._id, "closeTicket", { ticketId: ticket._id });
      return { message: "support.Ticket_closed" };
    },
  },
  {
    method: "POST",
    path: "/support/assign-ticket",
    auth: [UserType.ADMIN],
    handler(ctx) {
      const { db, body } = ctx;
      const ticket = ticketFor(ctx, body.ticketId);
      if (!ownerCanAssign(ticket)) fail(400, ctx.t("support.cannot_assign"));
      const role = db.roles.find((entry) => entry._id === String(body.assignTo ?? "") && entry.status === 1);
      if (Number(body.assignType) !== 2 || !role) fail(422, { assignTo: "Please choose a team." });
      const notes = String(body.assignmentNotes ?? "");
      if (notes.length > 500) fail(422, { assignmentNotes: "Notes cannot exceed 500 characters." });
      const userIds = Array.isArray(body.assignToUserIds) ? body.assignToUserIds.map(String) : [];
      Object.assign(ticket, {
        reviewStatus: Review.APPROVED,
        assignType: 2,
        assignToRoleId: role._id,
        assignToRoleName: role.name,
        assignToUserIds: userIds,
        assignmentNotes: notes,
        approvedAt: nowIso(),
      });
      const names = userIds.map((id) => findUser(db, id)?.name).filter(Boolean).join(", ");
      db.supportHistory.push({
        _id: newId(),
        ticketId: ticket._id,
        action: "ASSIGNED",
        actionBy: userData(ctx.user),
        actionAssign: { name: role.name, type: 2, specificUserName: names },
        notes,
        createdAt: nowIso(),
      });
      return { message: "support.Ticket_assigned" };
    },
  },
  {
    method: "GET",
    path: "/support/escalation-history",
    auth: ADMINS,
    permissions: supportPermission(),
    handler(ctx) {
      const ticket = ticketFor(ctx, ctx.query.ticketId);
      const rows = ctx.db.supportHistory.filter((row) => row.ticketId === ticket._id).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
      return { data: rows };
    },
  },
  {
    method: "GET",
    path: "/common/roles-list",
    auth: [UserType.ADMIN],
    handler(ctx) {
      const rows = ctx.db.roles.filter((role) => role.status === 1 && role.permissions.includes(LIST));
      return { message: "common.roles_found", data: rows.map((role) => ({ _id: role._id, roleName: role.name })) };
    },
  },
  {
    method: "GET",
    path: "/common/role-users",
    auth: [UserType.ADMIN],
    handler(ctx) {
      const roleId = String(ctx.query.roleId ?? "");
      const rows = ctx.db.users.filter((user) => user.userType === UserType.SUB_ADMIN && user.roleId === roleId && user.isActive === 1 && user.isDeleted === 0);
      return { message: "common.users_found", data: rows.map((user) => ({ _id: user._id, name: user.name, email: user.email })) };
    },
  },
  {
    prefix: "/support/export-ticket",
    handler(raw) {
      const user = authorize(raw, ADMINS, [LIST]);
      if (!user) return;
      const query = Object.fromEntries(raw.url.searchParams);
      const format = Number(query.exportType);
      if (![1, 2].includes(format)) return raw.sendJson(raw.res, 422, { error: { exportType: "Export type is required." } });
      const rows = visibleTickets(raw.state.db, user).sort(newest);
      sendExport(raw.res, "support-tickets", format, [
        "Ticket,Subject,Raised by,Status,Created",
        ...rows.map((ticket) => [ticket.ticketNo, JSON.stringify(ticket.subject), JSON.stringify(findUser(raw.state.db, ticket.userId)?.name ?? ""), ticket.status, ticket.createdAt].join(",")),
      ]);
    },
  },

  // ---------------------------------------------------------------- SOS
  {
    method: "GET",
    path: "/sos/history",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_sos_list"] },
    handler(ctx) {
      let rows = ctx.db.sosAlerts.filter((row) => row.isDeleted === 0);
      const from = dayBound(ctx.query.startDate, false);
      const to = dayBound(ctx.query.endDate, true);
      if (from !== null) rows = rows.filter((row) => Date.parse(row.createdAt) >= from);
      if (to !== null) rows = rows.filter((row) => Date.parse(row.createdAt) <= to);
      const { data, meta } = paging(ctx.query, [...rows].sort(newest));
      return { message: "sos.history_found", data, meta };
    },
  },
  {
    prefix: "/sos/details/",
    handler(raw) {
      const user = authorize(raw, ADMINS, ["admin_sos_list"]);
      if (!user) return;
      const id = raw.url.pathname.slice("/sos/details/".length);
      const row = raw.state.db.sosAlerts.find((entry) => entry._id === id && entry.isDeleted === 0);
      const words = texts(raw.req.headers.lang);
      if (!row) return raw.sendJson(raw.res, 404, { error: words["sos.not_found"] });
      answer(raw, 200, { message: words["sos.details_found"], data: row });
    },
  },
  {
    method: "POST",
    path: "/sos/response",
    auth: ADMINS,
    handler(ctx) {
      const { db, user, body } = ctx;
      const message = String(body.message ?? "").trim();
      if (message.length < 2 || message.length > 255) fail(422, { message: "Message must be between 2 and 255 characters." });
      const sos = db.sosAlerts.find((row) => row._id === String(body.sosId ?? "") && row.isDeleted === 0);
      if (!sos) fail(404, ctx.t("sos.not_found"));
      if (sos.userId === user._id) fail(403, ctx.t("sos.cannot_reply_own"));
      const reply = { _id: newId(), userId: user._id, message, createdAt: nowIso(), user: { _id: user._id, name: user.name } };
      sos.responses.push(reply);
      live(ctx.state).toAdmins("sosAlert", { type: "reply", data: { sosId: sos._id, reply } });
      return { message: "sos.response_added", data: reply };
    },
  },
  {
    prefix: "/sos/export",
    handler(raw) {
      const user = authorize(raw, ADMINS, ["admin_sos_list"]);
      if (!user) return;
      const query = Object.fromEntries(raw.url.searchParams);
      const format = Number(query.exportType);
      if (![1, 2].includes(format)) return raw.sendJson(raw.res, 422, { error: { exportType: "Export type is required." } });
      const rows = raw.state.db.sosAlerts.filter((row) => row.isDeleted === 0).sort(newest);
      sendExport(raw.res, "sos-alerts", format, [
        "When,Sender,Company,Site,Message",
        ...rows.map((row) => [row.createdAt, JSON.stringify(row.sender.name), JSON.stringify(row.company?.name ?? ""), JSON.stringify(row.siteManagement?.name ?? ""), JSON.stringify(row.message)].join(",")),
      ]);
    },
  },

  // ---------------------------------------------------------------- notes
  {
    method: "GET",
    path: "/note/get-notes",
    auth: ADMINS,
    handler(ctx) {
      const { db, user, query } = ctx;
      let rows = db.notes.filter((note) => note.isDeleted === 0);
      const type = Number.parseInt(query.userType, 10);
      if (type) {
        const types = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(type) ? [3, 4] : [type];
        rows = rows.filter((note) => types.includes(note.createdByType));
      } else rows = rows.filter((note) => note.createdBy === user._id);
      const search = String(query.search ?? "").trim().toLowerCase();
      if (search) rows = rows.filter((note) => note.title.toLowerCase().includes(search) || note.description.toLowerCase().includes(search));
      const { data, meta } = paging(query, [...rows].sort(newest));
      return { message: "note.list_found", data: data.map((note) => noteRow(db, note)), meta };
    },
  },
  {
    method: "POST",
    path: "/note/note-add-update",
    auth: ADMINS,
    handler(ctx) {
      const { db, user, body } = ctx;
      const title = String(body.title ?? "").trim();
      if (!title || title.length > 255) fail(422, { title: title ? "Title cannot exceed 255 characters." : "Title is required." });
      const document = (Array.isArray(body.document) ? body.document : []).map((file) => ({
        _id: newId(),
        name: String(file.name ?? ""),
        fileUrl: String(file.path ?? ""),
        fileType: String(file.type ?? ""),
        fileSize: Number(file.size) || 0,
        thumbnail: String(file.thumbnail ?? ""),
      }));
      if (body.noteId) {
        const note = db.notes.find((row) => row._id === String(body.noteId) && row.isDeleted === 0);
        if (!note) fail(404, ctx.t("note.not_found"));
        if (note.createdBy !== user._id) fail(403, ctx.t("note.not_owner"));
        Object.assign(note, { title, description: String(body.description ?? ""), document: body.document === undefined ? note.document : document });
        return { message: "note.updated", data: noteRow(db, note) };
      }
      const note = {
        _id: newId(),
        title,
        description: String(body.description ?? ""),
        date: body.date ? String(body.date) : nowIso(),
        createdBy: user._id,
        createdByType: user.userType,
        document,
        companyId: null,
        siteName: "",
        companyName: "",
        createdAt: nowIso(),
        isDeleted: 0,
      };
      db.notes.push(note);
      return { message: "note.added", data: noteRow(db, note) };
    },
  },
  {
    method: "DELETE",
    path: "/note/delete-note",
    auth: ADMINS,
    handler(ctx) {
      const note = ctx.db.notes.find((row) => row._id === String(ctx.query.noteId ?? "") && row.isDeleted === 0);
      if (!note) fail(404, ctx.t("note.not_found"));
      if (note.createdBy !== ctx.user._id) fail(403, ctx.t("note.not_owner"));
      note.isDeleted = 1;
      return { message: "note.deleted" };
    },
  },

  // ---------------------------------------------------------------- feedback
  {
    method: "GET",
    path: "/feedback/get-feedbacks",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["feedback_list"] },
    handler(ctx) {
      const { db, query } = ctx;
      let rows = db.feedbacks.filter((row) => row.isDeleted === 0);
      if (query.userType) {
        const types = String(query.userType).split(",").map(Number);
        rows = rows.filter((row) => types.includes(row.createdByType));
      }
      if (query.rating) rows = rows.filter((row) => row.rating === Number(query.rating));
      if (query.topic) rows = rows.filter((row) => row.topic === Number(query.topic));
      const search = String(query.search ?? "");
      if (search) {
        const pattern = regex(search);
        rows = rows.filter((row) => pattern.test(row.description));
      }
      const { data, meta } = paging(query, [...rows].sort(newest));
      const writer = (row) =>
        findUser(db, row.createdBy) ?? db.sites?.find((site) => site._id === row.createdBy) ?? db.guards?.find((guard) => guard._id === row.createdBy);
      return {
        message: "feedback.list_found",
        data: data.map((row) => ({
          _id: row._id,
          rating: row.rating,
          topic: row.topic,
          description: row.description,
          createdBy: { _id: row.createdBy, name: writer(row)?.name ?? "", userType: row.createdByType },
          createdByType: row.createdByType,
          createdAt: row.createdAt,
        })),
        meta,
      };
    },
  },
  {
    method: "POST",
    path: "/feedback/add-feedback",
    auth: [UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR],
    handler(ctx) {
      const rating = Number(ctx.body.rating);
      const topic = Number(ctx.body.topic);
      const description = String(ctx.body.description ?? "");
      const problems = {};
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) problems.rating = "Rating must be between 1 and 5.";
      if (!Number.isInteger(topic) || topic < 1 || topic > 4) problems.topic = "Please choose a topic.";
      if (description.length > 300) problems.description = "Description cannot exceed 300 characters.";
      if (Object.keys(problems).length) fail(422, problems);
      const row = { _id: newId(), rating, topic, description, createdBy: ctx.user._id, createdByType: ctx.user.userType, createdAt: nowIso(), isDeleted: 0 };
      ctx.db.feedbacks.push(row);
      return { message: "feedback.added", data: row };
    },
  },

  // ---------------------------------------------------------------- notifications
  {
    method: "GET",
    path: "/notification/list",
    auth: [],
    handler(ctx) {
      let rows = ctx.db.notifications.filter((row) => row.receiverId === ctx.user._id && row.isDeleted === 0);
      if (ctx.query.notificationType) rows = rows.filter((row) => row.notificationType === Number(ctx.query.notificationType));
      const { data, meta } = paging(ctx.query, [...rows].sort(newest));
      return { message: "notification.list_found", data: data.map((row) => notificationRow(ctx.db, row)), meta };
    },
  },
  {
    method: "PUT",
    path: "/notification/read",
    auth: [],
    handler(ctx) {
      const row = ctx.db.notifications.find((entry) => entry._id === String(ctx.query.notificationId ?? "") && entry.receiverId === ctx.user._id && entry.isDeleted === 0);
      if (!row) fail(404, ctx.t("notification.not_found"));
      row.isRead = true;
      bellChanged(ctx, ctx.user._id, { type: "read", data: { notificationId: row._id } });
      return { message: "notification.read" };
    },
  },
  {
    method: "PUT",
    path: "/notification/read-all",
    auth: [],
    handler(ctx) {
      for (const row of ctx.db.notifications) if (row.receiverId === ctx.user._id) row.isRead = true;
      bellChanged(ctx, ctx.user._id, { type: "readAll", data: {} });
      return { message: "notification.read_all" };
    },
  },
  {
    method: "DELETE",
    path: "/notification/delete",
    auth: [],
    handler(ctx) {
      const row = ctx.db.notifications.find((entry) => entry._id === String(ctx.query.notificationId ?? "") && entry.receiverId === ctx.user._id && entry.isDeleted === 0);
      if (!row) fail(404, ctx.t("notification.not_found"));
      row.isDeleted = 1;
      bellChanged(ctx, ctx.user._id, { type: "delete", data: { notificationId: row._id } });
      return { message: "notification.deleted" };
    },
  },
  {
    method: "DELETE",
    path: "/notification/delete-all",
    auth: [],
    handler(ctx) {
      for (const row of ctx.db.notifications) if (row.receiverId === ctx.user._id) row.isDeleted = 1;
      bellChanged(ctx, ctx.user._id, { type: "deleteAll", data: {} });
      return { message: "notification.deleted_all" };
    },
  },

  // ---------------------------------------------------------------- practice-only live events
  {
    prefix: "/__mock-realtime/",
    async handler({ req, res, url, method, state, sendJson, readRaw }) {
      // GET /__mock-realtime/connected?user=<id>: how many live connections that account has (tests wait for one).
      if (method === "GET" && url.pathname === "/__mock-realtime/connected") {
        const sockets = (await state.realtime?.io.in(`user:${url.searchParams.get("user") ?? ""}`).fetchSockets()) ?? [];
        return sendJson(res, 200, { connected: sockets.length });
      }
      if (method !== "POST") return sendJson(res, 405, { error: "POST only" });
      const raw = (await readRaw(req)).toString("utf8");
      const body = raw.trim() ? JSON.parse(raw) : {};
      const db = state.db;
      if (url.pathname === "/__mock-realtime/sos") {
        const template = db.sosAlerts[Number(body.like ?? 0) % db.sosAlerts.length];
        const createdAt = nowIso();
        const sos = { ...structuredClone(template), _id: newId(), message: body.message ?? "Guard needs help at the main gate now.", alertTime: createdAt, createdAt, responses: [] };
        db.sosAlerts.push(sos);
        live(state).toAdmins("sosAlert", { type: "new", data: sos });
        notify({ state }, adminIds(db), { notificationType: 1, sosId: sos._id, senderId: sos.userId });
        return sendJson(res, 200, { ok: true, sosId: sos._id });
      }
      if (url.pathname === "/__mock-realtime/chat") {
        if (!state.realtime?.chatSend) return sendJson(res, 409, { error: "No practice socket" });
        const message = state.realtime.chatSend(String(body.from ?? ""), String(body.to ?? ""), String(body.msg ?? "Hello from the practice server."));
        return sendJson(res, message ? 200 : 400, message ? { ok: true, message } : { error: "Cannot send" });
      }
      return sendJson(res, 404, { error: "Not found" });
    },
  },
];

export default routes;
