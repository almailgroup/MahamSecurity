/**
 * The inbox (peer and group chat) over the socket (backend socket/chatHandler.ts): reading what the
 * server sends, who an admin may write to, and the small rules the screen needs. Pure, so tested.
 */
import { z } from "zod";

import { MessageType } from "@/lib/media/files";

export const CHAT_MESSAGE_MAX = 2000;
export const GROUP_NAME_MIN = 3;
export const GROUP_NAME_MAX = 100;
export const GROUP_DESCRIPTION_MAX = 500;
export const INBOX_PAGE_SIZE = 30;
export const MESSAGES_PAGE_SIZE = 30;
export const CONTACTS_PAGE_SIZE = 20;
/** The backend's default (DEFAULT_CHAT_MESSAGE_EDIT_WINDOW_MINUTES) when the server sends none. */
export const DEFAULT_EDIT_WINDOW_MINUTES = 15;

export type ChatPerson = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  photo: string | null;
  userType: number;
  siteName: string;
};

export type ChatGroup = {
  id: string;
  commonId: string;
  name: string;
  description: string;
  image: string | null;
  createdBy: string;
  memberCount: number;
};

export type ChatMedia = { key: string; name: string };

export type SystemEvent = {
  kind: string;
  actorId: string;
  actorName: string;
  targetIds: string[];
  targetNames: string[];
};

export type ChatMessage = {
  id: string;
  commonId: string;
  from: string;
  to: string;
  fromName: string;
  type: number;
  text: string;
  media: ChatMedia[];
  location: { latitude: number; longitude: number } | null;
  system: SystemEvent | null;
  deleted: boolean;
  editedAt: string | null;
  reply: { id: string; from: string; fromName: string; text: string; type: number } | null;
  createdAt: string;
};

export type Conversation = {
  commonId: string;
  kind: "direct" | "group";
  unread: number;
  stopped: boolean;
  stopReason: string;
  peer: ChatPerson | null;
  group: ChatGroup | null;
  last: ChatMessage | null;
  isGroupAdmin: boolean;
  updatedAt: string;
};

export type GroupMember = ChatPerson & { isCreator: boolean };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const num = (value: unknown, fallback = 0) => {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  return Number.isFinite(n) ? n : fallback;
};
const date = (value: unknown) => {
  const text = str(value);
  return text && !Number.isNaN(Date.parse(text)) ? text : "";
};

export function toPerson(value: unknown): ChatPerson | null {
  if (!isRecord(value)) return null;
  const id = str(value._id);
  if (!id) return null;
  return {
    id,
    name: str(value.name).trim(),
    email: str(value.email).trim(),
    mobile: str(value.mobile).trim(),
    photo: str(value.profileImage) || null,
    userType: num(value.userType),
    siteName: str(value.siteManagementName).trim(),
  };
}

export function toPeople(value: unknown): ChatPerson[] {
  return (Array.isArray(value) ? value : []).flatMap((entry) => {
    const person = toPerson(entry);
    return person ? [person] : [];
  });
}

export function toGroup(value: unknown): ChatGroup | null {
  if (!isRecord(value)) return null;
  const id = str(value._id);
  const commonId = str(value.commonId) || (id ? `group_${id}` : "");
  if (!commonId) return null;
  const memberIds = Array.isArray(value.memberIds) ? value.memberIds : [];
  return {
    id,
    commonId,
    name: str(value.name).trim(),
    description: str(value.description).trim(),
    image: str(value.image) || null,
    createdBy: str(isRecord(value.createdBy) ? value.createdBy._id : value.createdBy),
    memberCount: num(value.memberCount, memberIds.length),
  };
}

function toSystem(value: unknown): SystemEvent | null {
  if (!isRecord(value) || !str(value.kind)) return null;
  const list = (entry: unknown) => (Array.isArray(entry) ? entry.map(str) : []);
  return {
    kind: str(value.kind),
    actorId: str(value.actorId),
    actorName: str(value.actorName).trim(),
    targetIds: list(value.targetIds),
    targetNames: list(value.targetNames),
  };
}

/** One message from `chatMessages`, `chatMessage`, `chatMessageEdited` or `chatMessageDeleted`. */
export function toChatMessage(value: unknown): ChatMessage | null {
  if (!isRecord(value)) return null;
  const id = str(value._id);
  const commonId = str(value.commonId);
  if (!id || !commonId) return null;
  const data = isRecord(value.messageData) ? value.messageData : {};
  const type = num(data.msgType, MessageType.TEXT);
  const media = (Array.isArray(data.media) ? data.media : []).flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const key = str(entry.media);
    return key ? [{ key, name: str(entry.name).trim() }] : [];
  });
  const latitude = num(data.latitude, Number.NaN);
  const longitude = num(data.longitude, Number.NaN);
  const replyRaw = isRecord(value.replyMsg) ? value.replyMsg : null;
  const replyData = replyRaw && isRecord(replyRaw.messageData) ? replyRaw.messageData : {};
  const deleted = value.isDeleted === true || value.isDeleted === 1;
  return {
    id,
    commonId,
    from: str(value.from),
    to: str(value.to),
    fromName: str(value.fromName).trim(),
    type,
    text: deleted ? "" : str(data.msg),
    media: deleted ? [] : media,
    location:
      !deleted && type === MessageType.LOCATION && Number.isFinite(latitude) && Number.isFinite(longitude)
        ? { latitude, longitude }
        : null,
    system: type === MessageType.SYSTEM ? toSystem(data.systemEvent) : null,
    deleted,
    editedAt: date(value.editAt) || null,
    reply: replyRaw
      ? {
          id: str(replyRaw._id) || str(value.replyMsgId),
          from: str(replyRaw.from),
          fromName: str(replyRaw.fromName).trim(),
          text: str(replyData.msg),
          type: num(replyData.msgType, MessageType.TEXT),
        }
      : null,
    createdAt: date(value.createdAt),
  };
}

export function toChatMessages(value: unknown): ChatMessage[] {
  return (Array.isArray(value) ? value : []).flatMap((entry) => {
    const message = toChatMessage(entry);
    return message ? [message] : [];
  });
}

const byTime = (a: ChatMessage, b: ChatMessage) =>
  a.createdAt === b.createdAt ? a.id.localeCompare(b.id) : a.createdAt.localeCompare(b.createdAt);

/**
 * Adds messages to the ones on screen, oldest first. A message that comes again (the sender gets
 * its own message twice, edits and deletions come as whole messages) replaces the one shown,
 * keeping the sender name and reply the edit payload leaves out.
 */
export function mergeChatMessages(current: readonly ChatMessage[], incoming: readonly ChatMessage[]): ChatMessage[] {
  const map = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) {
    const before = map.get(message.id);
    map.set(
      message.id,
      before
        ? {
            ...before,
            ...message,
            fromName: message.fromName || before.fromName,
            reply: message.reply ?? before.reply,
            createdAt: message.createdAt || before.createdAt,
          }
        : message,
    );
  }
  return [...map.values()].sort(byTime);
}

export function toConversation(value: unknown): Conversation | null {
  if (!isRecord(value)) return null;
  const commonId = str(value.commonId);
  if (!commonId) return null;
  const kind = value.conversationType === "group" || commonId.startsWith("group_") ? "group" : "direct";
  return {
    commonId,
    kind,
    unread: Math.max(0, num(value.unreadCount)),
    stopped: value.isStopped === true,
    stopReason: str(value.stopReason),
    peer: kind === "direct" ? toPerson(value.peer) : null,
    group: kind === "group" ? toGroup(value.group) : null,
    last: toChatMessage(value.lastMessage),
    isGroupAdmin: value.isGroupAdmin === true,
    updatedAt: date(value.updatedAt),
  };
}

export function toConversations(value: unknown): Conversation[] {
  return (Array.isArray(value) ? value : []).flatMap((entry) => {
    const conversation = toConversation(entry);
    return conversation ? [conversation] : [];
  });
}

export function toMembers(value: unknown): GroupMember[] {
  return (Array.isArray(value) ? value : []).flatMap((entry) => {
    const person = toPerson(entry);
    return person ? [{ ...person, isCreator: isRecord(entry) && entry.isAdmin === true }] : [];
  });
}

export type InboxFilter = "all" | "unread" | "groups";
export const inboxFilters: readonly InboxFilter[] = ["all", "unread", "groups"];

/** The old inbox's All / Unread / Groups, applied to the conversations loaded so far. */
export function filterConversations(list: readonly Conversation[], filter: InboxFilter): Conversation[] {
  if (filter === "unread") return list.filter((conversation) => conversation.unread > 0);
  if (filter === "groups") return list.filter((conversation) => conversation.kind === "group");
  return [...list];
}

/** Who each account type may write to (chatContactHelper.listChatContactUsers). */
const writableTypes: Record<number, readonly number[]> = {
  1: [2, 3],
  2: [1, 3],
  // Company and Site panels (C6, chatContactHelper.ts): the company's office, sites, site
  // supervisors and employees, and Admin; site management its company and its own site's people.
  3: [1, 2, 4, 5, 6, 8],
  4: [1, 2, 3, 4, 5, 6, 8],
  6: [3, 4, 5, 8],
};

/** Company staff with a company role (userType 4) can write to admins; the server refuses the reply. */
export const STAFF_USER_TYPE = 4;

export type ReplyBlock = "staff" | "notContact" | "stopped" | null;

/**
 * Why the reply box would fail for this conversation, or null when it works. Groups take replies
 * from every member; one-to-one chats follow the contact rule above.
 */
export function chatReplyBlock(conversation: Pick<Conversation, "kind" | "stopped" | "peer">, viewerType: number): ReplyBlock {
  if (conversation.stopped) return "stopped";
  if (conversation.kind === "group") return null;
  const peerType = conversation.peer?.userType ?? 0;
  if ((writableTypes[viewerType] ?? []).includes(peerType)) return null;
  return peerType === STAFF_USER_TYPE ? "staff" : "notContact";
}

/** The server's edit rule (chatService.getMessages `canEdit`): own text, not deleted, inside the window. */
export function canEditMessage(
  message: ChatMessage,
  viewerId: string,
  { windowMinutes, now, stopped }: { windowMinutes: number; now: number; stopped: boolean },
): boolean {
  if (stopped || message.deleted || message.from !== viewerId || message.type !== MessageType.TEXT) return false;
  const sent = Date.parse(message.createdAt);
  return Number.isFinite(sent) && now - sent <= windowMinutes * 60_000;
}

export type Preview = "deleted" | "system" | "location" | "photo" | "video" | "voice" | "pdf" | "document" | "files" | "text";

/** What a message is, for the inbox's last-message line and the reply quote. */
export function previewOf(message: Pick<ChatMessage, "type" | "text" | "deleted" | "media">): Preview {
  if (message.deleted) return "deleted";
  if (message.type === MessageType.SYSTEM) return "system";
  if (message.type === MessageType.LOCATION) return "location";
  if (message.text.trim()) return "text";
  if (message.media.length > 1 || message.type === MessageType.MULTIPLE) return "files";
  switch (message.type) {
    case MessageType.IMAGE:
      return "photo";
    case MessageType.VIDEO:
      return "video";
    case MessageType.AUDIO:
      return "voice";
    case MessageType.PDF:
      return "pdf";
    case MessageType.DOCUMENT:
      return "document";
    default:
      return message.media.length ? "files" : "text";
  }
}

/** The media list `chatSend` expects for uploaded keys. */
export function mediaPayload(files: readonly { key: string; name: string }[]) {
  return files.map((file) => ({ media: file.key, name: file.name || file.key.slice(file.key.lastIndexOf("/") + 1), caption: "" }));
}

/** `chatError.error` keys the screen words itself (the rest show the server's sentence). */
export const chatErrorKeys = [
  "not_allowed",
  "conversation_not_found",
  "conversation_stopped",
  "message_required",
  "msg_too_long",
  "message_not_found",
  "edit_window_expired",
  "edit_text_only",
  "group_name_required",
  "group_name_min",
  "group_name_max",
  "group_min_members",
  "group_member_not_eligible",
  "group_create_not_allowed",
  "group_not_found",
  "group_not_member",
  "group_not_admin",
  "group_admin_cannot_leave",
  "group_cannot_remove_admin",
] as const;
export type ChatErrorKey = (typeof chatErrorKeys)[number];

export type ChatError = { event: string; key: ChatErrorKey | null; message: string };

export function readChatError(payload: unknown): ChatError | null {
  if (!isRecord(payload)) return null;
  const raw = str(payload.error).replace(/^chat\./, "");
  const key = (chatErrorKeys as readonly string[]).includes(raw) ? (raw as ChatErrorKey) : null;
  return { event: str(payload.event), key, message: str(payload.message).slice(0, 300) };
}

/** Group name and description as the server checks them; members only when creating. */
export function groupSchema(creating: boolean) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, { error: "chat.groups.nameRequired" })
      .min(GROUP_NAME_MIN, { error: "chat.groups.nameShort" })
      .max(GROUP_NAME_MAX, { error: "chat.groups.nameLong" }),
    description: z.string().trim().max(GROUP_DESCRIPTION_MAX, { error: "chat.groups.descriptionLong" }),
    memberIds: creating ? z.array(z.string()).min(1, { error: "chat.groups.membersRequired" }) : z.array(z.string()),
  });
}

/** The words of a group event, with "you" for the person reading. */
export function systemEventParts(event: SystemEvent, viewerId: string) {
  const actor = event.actorId === viewerId ? { you: true, name: "" } : { you: false, name: event.actorName };
  const targets = event.targetNames.map((name, index) =>
    event.targetIds[index] === viewerId ? { you: true, name: "" } : { you: false, name: name.trim() },
  );
  return { kind: event.kind, actor, targets };
}

/** `?c=` in the address: a conversation id from the inbox (`a_b` of two ids, or `group_<id>`). */
export function readConversationParam(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  return /^(group_[a-f\d]{24}|[a-f\d]{24}_[a-f\d]{24})$/i.test(text) ? text : "";
}
