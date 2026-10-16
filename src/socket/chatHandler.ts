import { Server, Socket } from "socket.io";
import i18next from "i18next";
import { User } from "../models/userModel";
import { isChatCapableUserType } from "../utils/helper/chatContactHelper";
import { chatUserRoom } from "../utils/helper/chatHelper";
import * as chatService from "../services/chatService";
import { ChatActor } from "../services/chatService";
import {
    chatCommonIdSchema,
    chatDeleteMessageSchema,
    chatEditSchema,
    chatGetContactsSchema,
    chatGetInboxSchema,
    chatGetMessagesSchema,
    chatOpenConversationSchema,
    chatReplySchema,
    chatSendSchema,
    parseChatPayload,
} from "../utils/validations/chat/chatValidator";
import { ChatMediaItem } from "../models/chatModel";
import { fallbackLng, languages } from "../i18n/i18n";

const resolveSocketLng = (client: Socket): string => {
    const raw = String(
        client.handshake.auth?.lang ||
            client.handshake.headers?.lang ||
            fallbackLng
    )
        .trim()
        .toLowerCase();
    return languages.includes(raw) ? raw : fallbackLng;
};

/** Only emit known chat.* i18n keys (never raw Zod/mongoose text). */
const normalizeChatErrorKey = (error: unknown): string => {
    const key = String(error || "").trim();
    if (key.startsWith("chat.")) return key;
    return "chat.error";
};

const emitError = (client: Socket, event: string, error: string) => {
    const lng = resolveSocketLng(client);
    const errorKey = normalizeChatErrorKey(error);
    const translated = String(
        i18next.t(errorKey, { lng, ns: "translation", defaultValue: "" })
    );
    const message =
        translated && translated !== errorKey
            ? translated
            : String(
                  i18next.t("chat.error", {
                      lng,
                      ns: "translation",
                      defaultValue: "Something went wrong with chat.",
                  })
              );
    client.emit("chatError", { event, error: errorKey, message });
};

const loadActor = async (userId: string): Promise<ChatActor | null> => {
    const user = await User.findById(userId)
        .select("_id userType companyId isActive isDeleted")
        .lean();
    if (!user || user.isDeleted === 1 || user.isActive !== 1) return null;
    if (!isChatCapableUserType(user.userType)) return null;
    return {
        _id: String(user._id),
        userType: user.userType,
        companyId: user.companyId ? String(user.companyId) : null,
    };
};

const errorCode = (err: unknown) =>
    normalizeChatErrorKey(
        (err as { code?: string })?.code ||
            (err as { message?: string })?.message ||
            "chat.error"
    );

export const chatHandler = (userId: string, io: Server, client: Socket) => {
    // Personal room for inbox list pushes
    client.join(chatUserRoom(userId));

    client.on("joinChat", async (data: { commonId?: string }) => {
        try {
            const parsed = parseChatPayload(chatCommonIdSchema, data);
            if (parsed.success === false) {
                emitError(client, "joinChat", parsed.error);
                return;
            }
            client.join(parsed.data.commonId);
        } catch {
            emitError(client, "joinChat", "chat.error");
        }
    });

    client.on("leaveChat", async (data: { commonId?: string }) => {
        try {
            const parsed = parseChatPayload(chatCommonIdSchema, data);
            if (parsed.success === false) {
                emitError(client, "leaveChat", parsed.error);
                return;
            }
            client.leave(parsed.data.commonId);
        } catch {
            emitError(client, "leaveChat", "chat.error");
        }
    });

    client.on("chatGetContacts", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatGetContacts", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatGetContactsSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatGetContacts", parsed.error);
                return;
            }
            const result = await chatService.getContacts(actor, parsed.data);
            client.emit("chatContacts", result);
        } catch (err) {
            emitError(client, "chatGetContacts", errorCode(err));
        }
    });

    client.on("chatGetInbox", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatGetInbox", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatGetInboxSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatGetInbox", parsed.error);
                return;
            }
            const result = await chatService.getInbox(actor, parsed.data);
            client.emit("chatInbox", result);
        } catch (err) {
            emitError(client, "chatGetInbox", errorCode(err));
        }
    });

    client.on("chatOpenConversation", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatOpenConversation", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatOpenConversationSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatOpenConversation", parsed.error);
                return;
            }
            const peerId = parsed.data.to || parsed.data.peerId!;
            const result = await chatService.openConversation(actor, peerId);
            client.emit("chatConversationOpened", result);
            if (result.peerInbox) {
                io.to(chatUserRoom(peerId)).emit("chatInboxUpdated", {
                    inbox: result.peerInbox,
                    peer: {
                        _id: actor._id,
                        userType: actor.userType,
                    },
                    commonId: result.commonId,
                });
            }
        } catch (err) {
            emitError(client, "chatOpenConversation", errorCode(err));
        }
    });

    client.on("chatGetMessages", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatGetMessages", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatGetMessagesSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatGetMessages", parsed.error);
                return;
            }
            const result = await chatService.getMessages(actor, {
                commonId: parsed.data.commonId,
                page: parsed.data.page,
                limit: parsed.data.limit,
            });
            client.emit("chatMessages", result);
        } catch (err) {
            emitError(client, "chatGetMessages", errorCode(err));
        }
    });

    client.on("chatSend", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatSend", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatSendSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatSend", parsed.error);
                return;
            }
            const { to, commonId, messageData, replyMsgId } = parsed.data;
            const result = await chatService.sendMessage(actor, {
                to,
                commonId,
                messageData: {
                    msg: messageData.msg ?? "",
                    msgType: messageData.msgType,
                    media: (messageData.media ?? []) as ChatMediaItem[],
                },
                replyMsgId,
            });
            client.emit("chatMessage", result.message);
            io.to(result.commonId).emit("chatMessage", result.message);
            if (result.peerInbox) {
                io.to(chatUserRoom(result.peerId)).emit("chatInboxUpdated", {
                    inbox: result.peerInbox,
                    lastMessage: result.message,
                    commonId: result.commonId,
                });
            }
        } catch (err) {
            emitError(client, "chatSend", errorCode(err));
        }
    });

    client.on("chatEdit", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatEdit", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatEditSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatEdit", parsed.error);
                return;
            }
            const result = await chatService.editMessage(actor, {
                messageId: parsed.data.messageId,
                msg: parsed.data.msg,
            });
            client.emit("chatMessageEdited", result.message);
            io.to(result.commonId).emit("chatMessageEdited", result.message);
        } catch (err) {
            emitError(client, "chatEdit", errorCode(err));
        }
    });

    client.on("chatReply", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatReply", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatReplySchema, data);
            if (parsed.success === false) {
                emitError(client, "chatReply", parsed.error);
                return;
            }
            const { to, commonId, messageData, replyMsgId } = parsed.data;
            const result = await chatService.sendMessage(actor, {
                to,
                commonId,
                messageData: {
                    msg: messageData.msg ?? "",
                    msgType: messageData.msgType,
                    media: (messageData.media ?? []) as ChatMediaItem[],
                },
                replyMsgId,
            });
            client.emit("chatMessage", result.message);
            io.to(result.commonId).emit("chatMessage", result.message);
            if (result.peerInbox) {
                io.to(chatUserRoom(result.peerId)).emit("chatInboxUpdated", {
                    inbox: result.peerInbox,
                    lastMessage: result.message,
                    commonId: result.commonId,
                });
            }
        } catch (err) {
            emitError(client, "chatReply", errorCode(err));
        }
    });

    client.on("chatDeleteMessage", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatDeleteMessage", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatDeleteMessageSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatDeleteMessage", parsed.error);
                return;
            }
            const result = await chatService.deleteMessage(actor, parsed.data.messageId);
            client.emit("chatMessageDeleted", result.message);
            io.to(result.commonId).emit("chatMessageDeleted", result.message);
        } catch (err) {
            emitError(client, "chatDeleteMessage", errorCode(err));
        }
    });

    client.on("chatRead", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatRead", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatCommonIdSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatRead", parsed.error);
                return;
            }
            const result = await chatService.markRead(actor, parsed.data.commonId);
            client.emit("chatReadDone", result);
        } catch (err) {
            emitError(client, "chatRead", errorCode(err));
        }
    });

    client.on("chatClear", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatClear", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatCommonIdSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatClear", parsed.error);
                return;
            }
            const result = await chatService.clearConversation(actor, parsed.data.commonId);
            client.emit("chatCleared", result);
            client.emit("chatInboxUpdated", { commonId: result.commonId, cleared: true });
        } catch (err) {
            emitError(client, "chatClear", errorCode(err));
        }
    });

    client.on("chatDeleteConversation", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatDeleteConversation", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatCommonIdSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatDeleteConversation", parsed.error);
                return;
            }
            const result = await chatService.deleteConversation(actor, parsed.data.commonId);
            client.emit("chatConversationDeleted", result);
            client.emit("chatInboxUpdated", { commonId: result.commonId, deleted: true });
        } catch (err) {
            emitError(client, "chatDeleteConversation", errorCode(err));
        }
    });
};

/** Notify both participants that a peer conversation was stopped. */
export const emitChatConversationsStopped = (
    io: Server,
    notifies: Array<{
        commonId: string;
        guardId: string;
        peerId: string;
        contextSiteId: string | null;
        stopReason: string;
    }>
) => {
    for (const n of notifies) {
        const payload = {
            commonId: n.commonId,
            stopReason: n.stopReason,
            contextSiteId: n.contextSiteId,
            isStopped: true,
        };
        io.to(chatUserRoom(n.guardId)).emit("chatConversationStopped", payload);
        io.to(chatUserRoom(n.peerId)).emit("chatConversationStopped", payload);
        io.to(n.commonId).emit("chatConversationStopped", payload);
    }
};

/** Notify both participants that a peer conversation was resumed (e.g. SS reassigned). */
export const emitChatConversationsResumed = (
    io: Server,
    notifies: Array<{
        commonId: string;
        guardId: string;
        peerId: string;
        contextSiteId: string | null;
    }>
) => {
    for (const n of notifies) {
        const payload: {
            commonId: string;
            contextSiteId: string | null;
            isStopped: boolean;
            stopReason: string | null;
        } = {
            commonId: n.commonId,
            contextSiteId: n.contextSiteId,
            isStopped: false,
            stopReason: null,
        };
        io.to(chatUserRoom(n.guardId)).emit("chatConversationResumed", payload);
        io.to(chatUserRoom(n.peerId)).emit("chatConversationResumed", payload);
        io.to(n.commonId).emit("chatConversationResumed", payload);
    }
};
