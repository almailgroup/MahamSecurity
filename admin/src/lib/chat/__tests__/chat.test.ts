import { describe, expect, it } from "vitest";

import { MessageType } from "@/lib/media/files";

import {
  canEditMessage,
  chatReplyBlock,
  filterConversations,
  groupSchema,
  mediaPayload,
  mergeChatMessages,
  previewOf,
  readChatError,
  readConversationParam,
  systemEventParts,
  toChatMessage,
  toConversations,
  toMembers,
  type ChatMessage,
  type Conversation,
} from "../chat";

const A = "66a1b2c3d4e5f60718293a01";
const B = "66c1b2c3d4e5f60718293c01";

const raw = (overrides: Record<string, unknown> = {}) => ({
  _id: "6801b2c3d4e5f60718293d01",
  commonId: `${A}_${B}`,
  from: A,
  to: B,
  fromName: " Fahad ",
  messageData: { msgType: 1, msg: "Shift report ready" },
  createdAt: "2026-12-16T08:00:00.000Z",
  ...overrides,
});

const message = (overrides: Partial<ChatMessage> = {}): ChatMessage => ({ ...toChatMessage(raw())!, ...overrides });

describe("chat messages", () => {
  it("reads text, media, location, replies and deleted messages", () => {
    const text = toChatMessage(raw({ editAt: "2026-12-16T08:05:00.000Z", replyMsg: { _id: "r1", from: B, fromName: "Gulf", messageData: { msg: "Hi" } } }));
    expect(text).toMatchObject({ fromName: "Fahad", text: "Shift report ready", editedAt: "2026-12-16T08:05:00.000Z" });
    expect(text?.reply).toMatchObject({ id: "r1", fromName: "Gulf", text: "Hi", type: MessageType.TEXT });

    const files = toChatMessage(raw({ messageData: { msgType: 5, media: [{ media: "chat/a.png", name: "a.png" }, { media: "" }] } }));
    expect(files?.media).toEqual([{ key: "chat/a.png", name: "a.png" }]);

    const place = toChatMessage(raw({ messageData: { msgType: 6, latitude: "29.37", longitude: 47.98 } }));
    expect(place?.location).toEqual({ latitude: 29.37, longitude: 47.98 });

    const gone = toChatMessage(raw({ isDeleted: true, messageData: { msgType: 2, msg: "secret", media: [{ media: "chat/x.png" }] } }));
    expect(gone).toMatchObject({ deleted: true, text: "", media: [] });

    expect(toChatMessage({ _id: "x" })).toBeNull();
    expect(toChatMessage("nope")).toBeNull();
  });

  it("merges repeats and keeps what the edit payload leaves out, oldest first", () => {
    const first = message({ id: "m2", createdAt: "2026-12-16T09:00:00.000Z" });
    const older = message({ id: "m1", createdAt: "2026-12-16T07:00:00.000Z" });
    const edited = { ...first, text: "Edited", fromName: "", reply: null, createdAt: "" };
    const merged = mergeChatMessages([first], [older, edited]);
    expect(merged.map((entry) => entry.id)).toEqual(["m1", "m2"]);
    expect(merged[1]).toMatchObject({ text: "Edited", fromName: "Fahad", createdAt: "2026-12-16T09:00:00.000Z" });
  });

  it("names what the last message was", () => {
    const base = { text: "", deleted: false, media: [] };
    expect(previewOf({ ...base, type: MessageType.TEXT, text: "Hello" })).toBe("text");
    expect(previewOf({ ...base, type: MessageType.IMAGE, media: [{ key: "a.png", name: "" }] })).toBe("photo");
    expect(previewOf({ ...base, type: MessageType.AUDIO, media: [{ key: "a.wav", name: "" }] })).toBe("voice");
    expect(previewOf({ ...base, type: MessageType.MULTIPLE, media: [{ key: "a", name: "" }, { key: "b", name: "" }] })).toBe("files");
    expect(previewOf({ ...base, type: MessageType.LOCATION })).toBe("location");
    expect(previewOf({ ...base, type: MessageType.SYSTEM })).toBe("system");
    expect(previewOf({ ...base, type: MessageType.TEXT, deleted: true })).toBe("deleted");
  });

  it("lets people edit their own text within the window only", () => {
    const now = Date.parse("2026-12-16T08:10:00.000Z");
    const rules = { windowMinutes: 15, now, stopped: false };
    expect(canEditMessage(message(), A, rules)).toBe(true);
    expect(canEditMessage(message(), B, rules)).toBe(false);
    expect(canEditMessage(message(), A, { ...rules, now: now + 10 * 60_000 })).toBe(false);
    expect(canEditMessage(message({ type: MessageType.IMAGE }), A, rules)).toBe(false);
    expect(canEditMessage(message({ deleted: true }), A, rules)).toBe(false);
    expect(canEditMessage(message(), A, { ...rules, stopped: true })).toBe(false);
  });
});

describe("conversations", () => {
  const list = toConversations([
    { commonId: `${A}_${B}`, unreadCount: 2, peer: { _id: B, name: "Gulf Shield", userType: 3 } },
    { commonId: "group_6803b2c3d4e5f60718293da1", conversationType: "group", group: { _id: "6803b2c3d4e5f60718293da1", name: " Night shift ", memberIds: [A, B] } },
    { commonId: `${A}_66d4b2c3d4e5f60718293e01`, unreadCount: -3, isStopped: true, stopReason: "USER_DEACTIVATED", peer: { _id: "66d4b2c3d4e5f60718293e01", userType: 4 } },
    { nothing: true },
  ]);

  it("reads direct chats and groups", () => {
    expect(list).toHaveLength(3);
    expect(list[1]).toMatchObject({ kind: "group", group: { name: "Night shift", memberCount: 2 }, peer: null });
    expect(list[2]?.unread).toBe(0);
  });

  it("filters loaded conversations", () => {
    expect(filterConversations(list, "unread").map((entry) => entry.unread)).toEqual([2]);
    expect(filterConversations(list, "groups").map((entry) => entry.kind)).toEqual(["group"]);
    expect(filterConversations(list, "all")).toHaveLength(3);
  });

  it("explains why a reply box is not offered", () => {
    const direct = (userType: number, stopped = false): Pick<Conversation, "kind" | "stopped" | "peer"> => ({
      kind: "direct",
      stopped,
      peer: { id: B, name: "", email: "", mobile: "", photo: null, userType, siteName: "" },
    });
    expect(chatReplyBlock(direct(3), 1)).toBeNull();
    expect(chatReplyBlock(direct(2), 1)).toBeNull();
    expect(chatReplyBlock(direct(1), 2)).toBeNull();
    expect(chatReplyBlock(direct(4), 1)).toBe("staff");
    expect(chatReplyBlock(direct(5), 1)).toBe("notContact");
    expect(chatReplyBlock(direct(3, true), 1)).toBe("stopped");
    expect(chatReplyBlock({ kind: "group", stopped: false, peer: null }, 2)).toBeNull();
  });

  it("marks the group creator among members", () => {
    expect(toMembers([{ _id: A, name: "Fahad", isAdmin: true }, { _id: B, name: "Gulf" }, null]).map((m) => m.isCreator)).toEqual([true, false]);
  });
});

describe("chat helpers", () => {
  it("accepts only real conversation ids from the address", () => {
    expect(readConversationParam(`${A}_${B}`)).toBe(`${A}_${B}`);
    expect(readConversationParam("group_6803b2c3d4e5f60718293da1")).toBe("group_6803b2c3d4e5f60718293da1");
    expect(readConversationParam("<script>")).toBe("");
    expect(readConversationParam(["x"])).toBe("");
  });

  it("reads server errors, known and unknown", () => {
    expect(readChatError({ event: "chatSend", error: "chat.conversation_stopped", message: "Stopped" })).toEqual({
      event: "chatSend",
      key: "conversation_stopped",
      message: "Stopped",
    });
    expect(readChatError({ error: "chat.something_new", message: "New" })?.key).toBeNull();
    expect(readChatError(null)).toBeNull();
  });

  it("builds the media list the server expects", () => {
    expect(mediaPayload([{ key: "chat/17_report.pdf", name: "" }])).toEqual([{ media: "chat/17_report.pdf", name: "17_report.pdf", caption: "" }]);
  });

  it("says 'you' for the reader in group events", () => {
    const parts = systemEventParts({ kind: "added", actorId: A, actorName: "Fahad", targetIds: [B, A], targetNames: [" Gulf ", "Fahad"] }, A);
    expect(parts.actor).toEqual({ you: true, name: "" });
    expect(parts.targets).toEqual([{ you: false, name: "Gulf" }, { you: true, name: "" }]);
  });

  it("checks the group form", () => {
    const create = groupSchema(true);
    // The form shows the first problem of each field.
    const errors = (input: unknown) => {
      const shown = new Map<string, string>();
      for (const issue of create.safeParse(input).error?.issues ?? []) {
        const field = String(issue.path[0]);
        if (!shown.has(field)) shown.set(field, issue.message);
      }
      return [...shown.values()];
    };
    expect(errors({ name: " ", description: "", memberIds: [] })).toEqual(["chat.groups.nameRequired", "chat.groups.membersRequired"]);
    expect(errors({ name: "ab", description: "", memberIds: [B] })).toEqual(["chat.groups.nameShort"]);
    expect(errors({ name: "x".repeat(101), description: "y".repeat(501), memberIds: [B] })).toEqual(["chat.groups.nameLong", "chat.groups.descriptionLong"]);
    expect(groupSchema(false).safeParse({ name: "Night shift", description: "", memberIds: [] }).success).toBe(true);
  });
});
