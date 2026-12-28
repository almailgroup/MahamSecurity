/**
 * The practice server's Socket.IO, like backend/src/socket: the token from `auth.token` (checked
 * like the HTTP routes), a personal room per user, `notificationCount` on connect, support ticket
 * rooms, `getActiveSosAlerts`, and the inbox (socket/chatHandler.ts) on the in-memory data of
 * mock/data/comms.mjs. HTTP routes send live events through `state.realtime`.
 */
import { randomBytes } from "node:crypto";

import { Server } from "socket.io";

import { activeCompanySos, companyContacts, isCompanyType, visibleCompanyTickets } from "../lib/company-chat.mjs";
import { findPerson } from "../lib/helpers.mjs";
import { verifyToken } from "../lib/jwt.mjs";
import { visibleTickets } from "../routes/comms.mjs";

const ADMINS = [1, 2];
/**
 * chatContactHelper.listChatContactUsers for the two admin account types; company owners (3) and
 * staff (4) may write to the admins, for the practice route that sends as them (/__mock-realtime/chat).
 */
const CONTACT_TYPES = { 1: [3, 2], 2: [3, 1], 3: [1, 2], 4: [1, 2] };
const GROUP_CREATORS = [1, 2, 3, 4, 6, 8];
const EDIT_WINDOW_MINUTES = 15;
const ACTIVE_SOS_MS = 10 * 60_000;
const MAX_TEXT = 2000;

const errorWords = {
  not_allowed: "You are not allowed to chat with this user.",
  conversation_not_found: "Conversation not found.",
  conversation_stopped: "This conversation was stopped because the employee site changed.",
  message_required: "Message text or media is required.",
  msg_too_long: "Message cannot exceed 2000 characters.",
  invalid_msg_type: "Invalid message type.",
  message_not_found: "Message not found.",
  edit_window_expired: "Edit time has expired for this message.",
  edit_text_only: "Only text messages can be edited.",
  common_id_required: "Conversation id is required.",
  invalid_payload: "Invalid chat payload.",
  group_name_required: "Group name is required.",
  group_name_min: "Group name must be at least 3 characters.",
  group_name_max: "Group name must be at most 100 characters.",
  group_min_members: "Add at least one member besides yourself.",
  group_member_not_eligible: "One or more selected members are not eligible for this group.",
  group_create_not_allowed: "You are not allowed to create a group.",
  group_not_found: "Group not found.",
  group_not_member: "You are not a member of this group.",
  group_not_admin: "Only the group creator can manage members.",
  group_admin_cannot_leave: "Group creators cannot leave. Delete the group instead.",
  group_cannot_remove_admin: "You cannot remove the group creator.",
};

class ChatError extends Error {
  constructor(key) {
    super(key);
    this.key = key;
  }
}
const refuse = (key) => {
  throw new ChatError(key);
};

const newId = () => randomBytes(12).toString("hex");
const nowIso = () => new Date().toISOString();
const pair = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
const isGroup = (commonId) => String(commonId ?? "").startsWith("group_");
const userRoom = (id) => `user:${id}`;
const isObjectId = (value) => /^[a-f\d]{24}$/i.test(String(value ?? ""));
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export default function attachRealtime({ server, state, env }) {
  const io = new Server(server, { cors: { origin: true, credentials: true }, transports: ["websocket", "polling"] });
  const db = () => state.db;
  const user = (id) => findPerson(db(), id);
  const person = (entry) => ({
    _id: entry._id,
    name: entry.name ?? "",
    email: entry.email ?? "",
    mobile: entry.mobile ?? "",
    profileImage: entry.profileImage || null,
    userType: entry.userType,
  });

  // ------------------------------------------------------------ helpers for HTTP routes
  const realtime = {
    io,
    toUser: (id, event, payload) => io.to(userRoom(id)).emit(event, payload),
    toRoom: (room, event, payload) => io.to(room).emit(event, payload),
    toAdmins: (event, payload) => {
      for (const entry of db().users) if (ADMINS.includes(entry.userType) && entry.isDeleted === 0) io.to(userRoom(entry._id)).emit(event, payload);
    },
    /** A practice message from `from` to `to` (POST /__mock-realtime/chat). */
    chatSend: (from, to, msg) => {
      const sender = user(from);
      if (!sender || !user(to)) return null;
      try {
        return send(sender, { to, messageData: { msg, msgType: 1 } }, null).message;
      } catch {
        return null;
      }
    },
  };
  state.realtime = realtime;

  // ------------------------------------------------------------ chat data
  const inboxOf = (userId, commonId) => db().chatInboxes.find((row) => row.from === userId && row.commonId === commonId) ?? null;
  const groupOf = (commonId) => db().chatGroups.find((group) => group.commonId === commonId && !group.isDeleted) ?? null;
  const groupMeta = (group) =>
    group
      ? {
          _id: group._id,
          name: group.name,
          image: group.image,
          description: group.description,
          createdBy: group.createdBy,
          commonId: group.commonId,
          memberCount: group.memberIds.length,
          memberIds: group.memberIds,
        }
      : null;
  const masked = (message) =>
    message.isDeleted ? { ...message, messageData: { msg: "", msgType: message.messageData.msgType ?? 1, media: [] } } : message;
  const payloadOf = (message) => {
    const sender = user(message.from);
    return { ...masked(message), fromName: sender?.name ?? "", fromProfileImage: sender?.profileImage || null };
  };

  function contactsFor(me, search) {
    const types = CONTACT_TYPES[me.userType] ?? [];
    // Company owners, staff and site management: lib/company-chat.mjs (batch C6).
    let rows = isCompanyType(me)
      ? companyContacts(db(), me)
      : db().users.filter((entry) => entry._id !== me._id && entry.isActive === 1 && entry.isDeleted === 0 && types.includes(entry.userType));
    const term = String(search ?? "").trim();
    if (term) {
      const pattern = new RegExp(escape(term), "i");
      rows = rows.filter((entry) => pattern.test(entry.name) || pattern.test(entry.email ?? "") || pattern.test(entry.mobile ?? ""));
    }
    return rows.sort((a, b) => a.name.localeCompare(b.name));
  }

  function page(rows, data) {
    const pageNo = Math.max(1, Number.parseInt(data?.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(data?.limit, 10) || 20));
    return { rows: rows.slice((pageNo - 1) * limit, pageNo * limit), meta: { total: rows.length, page: pageNo, limit } };
  }

  function visibleMessages(me, commonId) {
    const box = inboxOf(me._id, commonId);
    const cleanAt = box?.cleanAt ? Date.parse(box.cleanAt) : 0;
    return db().chatMessages.filter((message) => message.commonId === commonId && Date.parse(message.createdAt) > cleanAt);
  }

  function inboxRow(me, row) {
    const group = row.conversationType === "group" ? groupOf(row.commonId) : null;
    const peer = row.conversationType === "group" ? null : user(row.to);
    const last = visibleMessages(me, row.commonId).at(-1);
    return {
      ...row,
      peer: peer ? { ...person(peer), siteManagementName: "" } : null,
      group: groupMeta(group),
      lastMessage: last ? payloadOf(last) : null,
      isGroupAdmin: Boolean(group && group.createdBy === me._id),
    };
  }

  function canChat(me, peer) {
    if (isCompanyType(me)) return Boolean(peer && companyContacts(db(), me).some((entry) => entry._id === peer._id));
    return Boolean(peer && peer.isActive === 1 && (CONTACT_TYPES[me.userType] ?? []).includes(peer.userType));
  }

  function touch(commonId, from, message, unreadFor) {
    for (const row of db().chatInboxes) {
      if (row.commonId !== commonId) continue;
      row.updatedAt = message.createdAt;
      row.deletedAt = null;
      if (unreadFor.includes(row.from)) row.unreadCount += 1;
    }
  }

  function send(me, data, client) {
    const messageData = data?.messageData ?? {};
    const type = Number(messageData.msgType);
    if (![1, 2, 3, 4, 5, 6, 8, 9].includes(type)) refuse("invalid_msg_type");
    const text = typeof messageData.msg === "string" ? messageData.msg : "";
    if (text.length > MAX_TEXT) refuse("msg_too_long");
    const media = Array.isArray(messageData.media) ? messageData.media.filter((item) => item && item.media && item.name) : [];
    if (type === 6) {
      if (!Number.isFinite(messageData.latitude) || !Number.isFinite(messageData.longitude)) refuse("invalid_payload");
    } else if (!text.trim() && media.length === 0) refuse("message_required");
    const replyTo = data.replyMsgId ? db().chatMessages.find((row) => row._id === data.replyMsgId) : null;
    const base = {
      _id: newId(),
      messageData: { msg: text.trim(), msgType: type, media, latitude: messageData.latitude, longitude: messageData.longitude },
      isDeleted: false,
      editAt: null,
      replyMsgId: replyTo?._id ?? null,
      replyMsg: replyTo ? { _id: replyTo._id, from: replyTo.from, fromName: user(replyTo.from)?.name ?? "", messageData: masked(replyTo).messageData } : null,
      createdAt: nowIso(),
      from: me._id,
    };
    if (isGroup(data.commonId)) {
      const group = groupOf(data.commonId);
      if (!group) refuse("group_not_found");
      if (!group.memberIds.includes(me._id)) refuse("group_not_member");
      const message = { ...base, commonId: group.commonId, to: group._id, conversationType: "group" };
      db().chatMessages.push(message);
      touch(group.commonId, me._id, message, group.memberIds.filter((id) => id !== me._id));
      io.to(group.commonId).emit("chatMessage", payloadOf(message));
      for (const memberId of group.memberIds) {
        io.to(userRoom(memberId)).emit("chatInboxUpdated", { inbox: inboxOf(memberId, group.commonId), lastMessage: payloadOf(message), commonId: group.commonId, conversationType: "group" });
      }
      return { message: payloadOf(message) };
    }
    if (!isObjectId(data.to)) refuse("invalid_payload");
    const peer = user(data.to);
    const commonId = data.commonId || pair(me._id, data.to);
    const mine = inboxOf(me._id, commonId);
    if (mine?.isStopped) refuse("conversation_stopped");
    if (!canChat(me, peer)) refuse("not_allowed");
    for (const [from, to] of [
      [me._id, peer._id],
      [peer._id, me._id],
    ]) {
      if (!inboxOf(from, commonId)) {
        db().chatInboxes.push({ _id: newId(), from, to, commonId, conversationType: "direct", unreadCount: 0, isStopped: false, stopReason: null, deletedAt: null, cleanAt: null, readAt: null, updatedAt: nowIso() });
      }
    }
    const message = { ...base, commonId, to: peer._id, conversationType: "direct" };
    db().chatMessages.push(message);
    touch(commonId, me._id, message, [peer._id]);
    const payload = payloadOf(message);
    if (client) client.emit("chatMessage", payload);
    io.to(commonId).emit("chatMessage", payload);
    io.to(userRoom(peer._id)).emit("chatInboxUpdated", { inbox: inboxOf(peer._id, commonId), lastMessage: payload, commonId, conversationType: "direct" });
    if (!client) io.to(userRoom(me._id)).emit("chatInboxUpdated", { inbox: inboxOf(me._id, commonId), lastMessage: payload, commonId, conversationType: "direct" });
    return { message: payload };
  }

  function systemMessage(group, actor, kind, targets) {
    const message = {
      _id: newId(),
      commonId: group.commonId,
      from: actor._id,
      to: group._id,
      conversationType: "group",
      messageData: { msg: "", msgType: 7, media: [], systemEvent: { kind, actorId: actor._id, actorName: actor.name, targetIds: targets.map((entry) => entry._id), targetNames: targets.map((entry) => entry.name) } },
      isDeleted: false,
      editAt: null,
      replyMsgId: null,
      replyMsg: null,
      createdAt: nowIso(),
    };
    db().chatMessages.push(message);
    touch(group.commonId, actor._id, message, []);
    return payloadOf(message);
  }

  async function joinUser(userId, room, join = true) {
    const sockets = await io.in(userRoom(userId)).fetchSockets();
    for (const socket of sockets) {
      if (join) socket.join(room);
      else socket.leave(room);
    }
  }

  function checkGroupFields(data) {
    const name = String(data?.name ?? "").trim();
    if (!name) refuse("group_name_required");
    if (name.length < 3) refuse("group_name_min");
    if (name.length > 100) refuse("group_name_max");
    return { name, description: String(data?.description ?? "").trim().slice(0, 500), image: data?.image ? String(data.image).slice(0, 500) : null };
  }

  // ------------------------------------------------------------ connections
  io.use((socket, next) => {
    const token = String(socket.handshake.auth?.token ?? "");
    const payload = token ? verifyToken(token, env.MOCK_JWT_ACCESS_SECRET) : null;
    const sessions = payload?.id ? (state.sessions.get(payload.id) ?? []) : [];
    const me = payload?.id ? user(payload.id) : null;
    if (!payload || !sessions.some((entry) => entry.accessToken === token) || !me || me.isActive !== 1) return next(new Error("Authentication error"));
    socket.data.userId = me._id;
    next();
  });

  io.on("connection", (client) => {
    const userId = client.data.userId;
    const me = () => user(userId);
    client.join(userRoom(userId));
    for (const group of db().chatGroups) if (!group.isDeleted && group.memberIds.includes(userId)) client.join(group.commonId);
    const unread = db().notifications.filter((row) => row.receiverId === userId && row.isDeleted === 0 && !row.isRead).length;
    client.emit("notificationCount", { count: unread });

    const on = (event, handler) =>
      client.on(event, async (data) => {
        const actor = me();
        if (!actor) return client.emit("chatError", { event, error: "chat.not_allowed", message: errorWords.not_allowed });
        try {
          await handler(actor, data ?? {});
        } catch (error) {
          const key = error instanceof ChatError ? error.key : "invalid_payload";
          if (!(error instanceof ChatError)) console.error("[mock socket]", error);
          client.emit("chatError", { event, error: `chat.${key}`, message: errorWords[key] ?? "Something went wrong with chat." });
        }
      });

    // Support tickets and SOS.
    // Only people who may read the ticket get its live messages (canJoinSupportTicketRoom).
    client.on("joinSupportChat", (data) => {
      const actor = me();
      const ticketId = String(data?.ticketId ?? "");
      if (!actor || !ticketId) return;
      const tickets = isCompanyType(actor) ? visibleCompanyTickets(db(), actor) : ADMINS.includes(actor.userType) ? visibleTickets(db(), actor) : [];
      if (tickets.some((ticket) => ticket._id === ticketId)) client.join(ticketId);
      else client.emit("error", { message: "Ticket not found." });
    });
    client.on("leaveSupportChat", (data) => data?.ticketId && client.leave(String(data.ticketId)));
    client.on("getActiveSosAlerts", () => {
      if (isCompanyType(me())) {
        for (const sos of activeCompanySos(db(), me())) client.emit("sosAlert", { type: "new", data: sos });
        return;
      }
      if (!ADMINS.includes(me()?.userType)) return;
      for (const sos of db().sosAlerts) {
        if (sos.isDeleted === 0 && Date.now() - Date.parse(sos.createdAt) <= ACTIVE_SOS_MS) client.emit("sosAlert", { type: "new", data: sos });
      }
    });

    // Inbox.
    on("joinChat", (actor, data) => {
      if (!data.commonId) refuse("common_id_required");
      // Only members join a conversation's room; a refused join is ignored quietly (chatHandler.ts).
      const commonId = String(data.commonId);
      const member = isGroup(commonId) ? Boolean(groupOf(commonId)?.memberIds.includes(actor._id)) : Boolean(inboxOf(actor._id, commonId) && !inboxOf(actor._id, commonId).deletedAt);
      if (!member) return;
      client.join(commonId);
    });
    on("leaveChat", (_actor, data) => {
      if (data.commonId && !isGroup(data.commonId)) client.leave(String(data.commonId));
    });
    on("chatGetContacts", (actor, data) => {
      const { rows, meta } = page(contactsFor(actor, data.search), data);
      client.emit("chatContacts", { data: rows.map(person), meta, search: String(data.search ?? "").trim() });
    });
    on("chatGroupEligibleContacts", (actor, data) => {
      const { rows, meta } = page(contactsFor(actor, data.search), data);
      client.emit("chatGroupEligibleContacts", { data: rows.map(person), meta, search: String(data.search ?? "").trim() });
    });
    on("chatGetInbox", (actor, data) => {
      const search = String(data.search ?? "").trim();
      const mine = db().chatInboxes.filter((row) => row.from === actor._id && !row.deletedAt);
      let rows = mine;
      if (search) {
        const pattern = new RegExp(escape(search), "i");
        rows = rows.filter((row) => {
          if (row.conversationType === "group") return pattern.test(groupOf(row.commonId)?.name ?? "");
          const peer = user(row.to);
          return Boolean(peer) && (pattern.test(peer.name) || pattern.test(peer.email ?? "") || pattern.test(peer.mobile ?? ""));
        });
      }
      rows = [...rows].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
      const pageNo = Math.max(1, Number.parseInt(data.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(data.limit, 10) || 20));
      const unreadTotal = mine.reduce((sum, row) => sum + row.unreadCount, 0);
      client.emit("chatInbox", {
        data: rows.slice((pageNo - 1) * limit, pageNo * limit).map((row) => inboxRow(actor, row)),
        meta: { total: rows.length, page: pageNo, limit, unreadTotal },
        search,
      });
    });
    on("chatGetMessages", (actor, data) => {
      const commonId = String(data.commonId ?? "");
      if (!commonId) refuse("common_id_required");
      const box = inboxOf(actor._id, commonId);
      const group = isGroup(commonId) ? groupOf(commonId) : null;
      if (!box && !group) refuse("conversation_not_found");
      if (group && !group.memberIds.includes(actor._id)) refuse("group_not_member");
      const all = visibleMessages(actor, commonId);
      const pageNo = Math.max(1, Number.parseInt(data.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(data.limit, 10) || 20));
      const end = all.length - (pageNo - 1) * limit;
      const rows = all.slice(Math.max(0, end - limit), Math.max(0, end));
      const stopped = Boolean(box?.isStopped);
      client.emit("chatMessages", {
        data: rows.map((message) => ({
          ...payloadOf(message),
          canEdit:
            !message.isDeleted &&
            message.from === actor._id &&
            !stopped &&
            Number(message.messageData.msgType) === 1 &&
            Date.now() - Date.parse(message.createdAt) <= EDIT_WINDOW_MINUTES * 60_000,
        })),
        meta: { total: all.length, page: pageNo, limit, editWindowMinutes: EDIT_WINDOW_MINUTES },
        conversation: { commonId, conversationType: group ? "group" : "direct", isStopped: stopped, stopReason: box?.stopReason ?? null, group: groupMeta(group), isGroupAdmin: Boolean(group && group.createdBy === actor._id) },
      });
    });
    on("chatSend", (actor, data) => void send(actor, data, client));
    on("chatReply", (actor, data) => {
      if (!isObjectId(data.replyMsgId)) refuse("invalid_payload");
      send(actor, data, client);
    });
    on("chatEdit", (actor, data) => {
      const message = db().chatMessages.find((row) => row._id === data.messageId);
      if (!message || message.isDeleted) refuse("message_not_found");
      if (message.from !== actor._id) refuse("not_allowed");
      if (Number(message.messageData.msgType) !== 1) refuse("edit_text_only");
      if (inboxOf(actor._id, message.commonId)?.isStopped) refuse("conversation_stopped");
      if (Date.now() - Date.parse(message.createdAt) > EDIT_WINDOW_MINUTES * 60_000) refuse("edit_window_expired");
      const text = String(data.msg ?? "").trim();
      if (!text) refuse("message_required");
      if (text.length > MAX_TEXT) refuse("msg_too_long");
      message.messageData.msg = text;
      message.editAt = nowIso();
      const payload = { ...message };
      if (message.conversationType !== "group") client.emit("chatMessageEdited", payload);
      io.to(message.commonId).emit("chatMessageEdited", payload);
    });
    on("chatDeleteMessage", (actor, data) => {
      const message = db().chatMessages.find((row) => row._id === data.messageId);
      if (!message) refuse("message_not_found");
      if (message.from !== actor._id) refuse("not_allowed");
      if (inboxOf(actor._id, message.commonId)?.isStopped) refuse("conversation_stopped");
      message.isDeleted = true;
      const payload = masked(message);
      if (message.conversationType !== "group") client.emit("chatMessageDeleted", payload);
      io.to(message.commonId).emit("chatMessageDeleted", payload);
    });
    on("chatRead", (actor, data) => {
      const box = inboxOf(actor._id, String(data.commonId ?? ""));
      if (!box) refuse("conversation_not_found");
      box.unreadCount = 0;
      box.readAt = nowIso();
      client.emit("chatReadDone", { commonId: box.commonId, unreadCount: 0, readAt: box.readAt });
    });
    on("chatClear", (actor, data) => {
      const box = inboxOf(actor._id, String(data.commonId ?? ""));
      if (!box) refuse("conversation_not_found");
      box.cleanAt = nowIso();
      box.unreadCount = 0;
      client.emit("chatCleared", { commonId: box.commonId, cleanAt: box.cleanAt });
      client.emit("chatInboxUpdated", { commonId: box.commonId, cleared: true });
    });
    on("chatDeleteConversation", async (actor, data) => {
      const commonId = String(data.commonId ?? "");
      if (isGroup(commonId)) return leave(actor, commonId);
      const box = inboxOf(actor._id, commonId);
      if (!box) refuse("conversation_not_found");
      box.deletedAt = nowIso();
      box.unreadCount = 0;
      client.emit("chatConversationDeleted", { commonId, deletedAt: box.deletedAt, conversationType: "direct" });
      client.emit("chatInboxUpdated", { commonId, deleted: true });
    });

    // Groups.
    on("chatCreateGroup", async (actor, data) => {
      if (!GROUP_CREATORS.includes(actor.userType)) refuse("group_create_not_allowed");
      const fields = checkGroupFields(data);
      const ids = [...new Set((Array.isArray(data.memberIds) ? data.memberIds : []).map(String))].filter((id) => id !== actor._id);
      if (ids.length === 0) refuse("group_min_members");
      const allowed = new Set(contactsFor(actor, "").map((entry) => entry._id));
      if (ids.some((id) => !allowed.has(id))) refuse("group_member_not_eligible");
      const _id = newId();
      const group = { _id, commonId: `group_${_id}`, ...fields, createdBy: actor._id, memberIds: [actor._id, ...ids], isDeleted: false, createdAt: nowIso() };
      db().chatGroups.push(group);
      for (const memberId of group.memberIds) {
        db().chatInboxes.push({ _id: newId(), from: memberId, to: group._id, commonId: group.commonId, conversationType: "group", unreadCount: 0, isStopped: false, stopReason: null, deletedAt: null, cleanAt: null, readAt: null, updatedAt: nowIso() });
        await joinUser(memberId, group.commonId);
      }
      systemMessage(group, actor, "member_added", ids.map((id) => user(id)).filter(Boolean));
      for (const memberId of group.memberIds) {
        const row = inboxOf(memberId, group.commonId);
        io.to(userRoom(memberId)).emit("chatGroupCreated", { group: groupMeta(group), commonId: group.commonId, inbox: row });
        io.to(userRoom(memberId)).emit("chatInboxUpdated", { inbox: row, commonId: group.commonId, conversationType: "group", group: groupMeta(group) });
      }
    });
    on("chatUpdateGroup", (actor, data) => {
      const group = groupOf(data.commonId);
      if (!group) refuse("group_not_found");
      if (group.createdBy !== actor._id) refuse("group_not_admin");
      Object.assign(group, checkGroupFields(data));
      io.to(group.commonId).emit("chatGroupUpdated", { group: groupMeta(group), commonId: group.commonId });
      for (const memberId of group.memberIds) io.to(userRoom(memberId)).emit("chatInboxUpdated", { commonId: group.commonId, conversationType: "group", group: groupMeta(group) });
      client.emit("chatGroupUpdated", { group: groupMeta(group), commonId: group.commonId, saved: true });
    });
    on("chatGetGroupMembers", (actor, data) => {
      const group = groupOf(data.commonId);
      if (!group) refuse("group_not_found");
      if (!group.memberIds.includes(actor._id)) refuse("group_not_member");
      client.emit("chatGroupMembers", {
        group: groupMeta(group),
        commonId: group.commonId,
        members: group.memberIds.map((id) => user(id)).filter(Boolean).map((entry) => ({ ...person(entry), isAdmin: entry._id === group.createdBy })),
        isGroupAdmin: group.createdBy === actor._id,
      });
    });
    on("chatAddGroupMembers", async (actor, data) => {
      const group = groupOf(data.commonId);
      if (!group) refuse("group_not_found");
      if (group.createdBy !== actor._id) refuse("group_not_admin");
      const ids = [...new Set((Array.isArray(data.memberIds) ? data.memberIds : []).map(String))].filter((id) => !group.memberIds.includes(id));
      if (ids.length === 0) refuse("group_min_members");
      const allowed = new Set(contactsFor(actor, "").map((entry) => entry._id));
      if (ids.some((id) => !allowed.has(id))) refuse("group_member_not_eligible");
      group.memberIds.push(...ids);
      for (const id of ids) {
        const old = inboxOf(id, group.commonId);
        if (old) old.deletedAt = null;
        else db().chatInboxes.push({ _id: newId(), from: id, to: group._id, commonId: group.commonId, conversationType: "group", unreadCount: 0, isStopped: false, stopReason: null, deletedAt: null, cleanAt: nowIso(), readAt: null, updatedAt: nowIso() });
        await joinUser(id, group.commonId);
      }
      const system = systemMessage(group, actor, "member_added", ids.map((id) => user(id)).filter(Boolean));
      io.to(group.commonId).emit("chatMessage", system);
      io.to(group.commonId).emit("chatGroupMembersUpdated", { group: groupMeta(group), commonId: group.commonId, addedMemberIds: ids });
      for (const memberId of group.memberIds) io.to(userRoom(memberId)).emit("chatInboxUpdated", { inbox: inboxOf(memberId, group.commonId), lastMessage: system, commonId: group.commonId, conversationType: "group", group: groupMeta(group) });
    });
    on("chatRemoveGroupMember", async (actor, data) => {
      const group = groupOf(data.commonId);
      if (!group) refuse("group_not_found");
      if (group.createdBy !== actor._id) refuse("group_not_admin");
      const memberId = String(data.memberId ?? "");
      if (memberId === group.createdBy) refuse("group_cannot_remove_admin");
      if (!group.memberIds.includes(memberId)) refuse("group_not_member");
      group.memberIds = group.memberIds.filter((id) => id !== memberId);
      const box = inboxOf(memberId, group.commonId);
      if (box) box.deletedAt = nowIso();
      const system = systemMessage(group, actor, "member_removed", [user(memberId)].filter(Boolean));
      io.to(group.commonId).emit("chatMessage", system);
      await joinUser(memberId, group.commonId, false);
      io.to(userRoom(memberId)).emit("chatGroupRemoved", { commonId: group.commonId, group: groupMeta(group) });
      io.to(group.commonId).emit("chatGroupMembersUpdated", { group: groupMeta(group), commonId: group.commonId, removedMemberId: memberId });
      io.to(group.commonId).emit("chatInboxUpdated", { lastMessage: system, commonId: group.commonId, conversationType: "group", group: groupMeta(group) });
    });
    async function leave(actor, commonId) {
      const group = groupOf(commonId);
      if (!group) refuse("group_not_found");
      if (!group.memberIds.includes(actor._id)) refuse("group_not_member");
      if (group.createdBy === actor._id) refuse("group_admin_cannot_leave");
      group.memberIds = group.memberIds.filter((id) => id !== actor._id);
      const box = inboxOf(actor._id, group.commonId);
      if (box) box.deletedAt = nowIso();
      const system = systemMessage(group, actor, "member_left", []);
      io.to(group.commonId).emit("chatMessage", system);
      io.to(group.commonId).emit("chatInboxUpdated", { lastMessage: system, commonId: group.commonId, conversationType: "group" });
      await joinUser(actor._id, group.commonId, false);
      client.emit("chatGroupRemoved", { commonId: group.commonId, left: true });
      io.to(group.commonId).emit("chatGroupMembersUpdated", { commonId: group.commonId, removedMemberId: actor._id });
    }
    on("chatLeaveGroup", (actor, data) => leave(actor, String(data.commonId ?? "")));
    on("chatDeleteGroup", async (actor, data) => {
      const group = groupOf(data.commonId);
      if (!group) refuse("group_not_found");
      if (group.createdBy !== actor._id) refuse("group_not_admin");
      group.isDeleted = true;
      for (const row of db().chatInboxes) if (row.commonId === group.commonId) Object.assign(row, { deletedAt: nowIso(), unreadCount: 0 });
      for (const memberId of group.memberIds) {
        await joinUser(memberId, group.commonId, false);
        io.to(userRoom(memberId)).emit("chatGroupDeleted", { commonId: group.commonId, groupId: group._id });
      }
    });
  });

  // `server.close()` waits for open connections: end the sockets first.
  const close = server.close.bind(server);
  server.close = (callback) => {
    io.disconnectSockets(true);
    io.engine.close();
    return close(callback);
  };
}
