import { Server, Socket } from "socket.io";
import i18next from "i18next";
import { User } from "../models/userModel";
import { isChatCapableUserType } from "../utils/helper/chatContactHelper";
import { isGroupCommonId } from "../utils/helper/chatGroupHelper";
import {
    chatUserRoom,
    joinUserSocketsToRoom,
    leaveUserSocketsFromRoom,
} from "../utils/helper/chatHelper";
import * as chatService from "../services/chatService";
import { ChatActor } from "../services/chatService";
import {
    chatAddGroupMembersSchema,
    chatCommonIdSchema,
    chatCreateGroupSchema,
    chatDeleteMessageSchema,
    chatEditSchema,
    chatGetContactsSchema,
    chatGetInboxSchema,
    chatGetMessagesSchema,
    chatGroupEligibleContactsSchema,
    chatRemoveGroupMemberSchema,
    chatReplySchema,
    chatSendSchema,
    chatUpdateGroupSchema,
    parseChatPayload,
} from "../utils/validations/chat/chatValidator";
import { ChatMediaItem } from "../models/chatModel";
import { ConversationType } from "../utils/enum";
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

const emitMessageDelivery = (
    io: Server,
    client: Socket,
    result: Awaited<ReturnType<typeof chatService.sendMessage>>
) => {
    const isGroup = result.conversationType === ConversationType.GROUP;
    if (isGroup) {
        // Online members (including sender) are auto-joined to the group room.
        io.to(result.commonId).emit("chatMessage", result.message);
        for (const inbox of result.memberInboxes || []) {
            const memberId = String(inbox.from);
            io.to(chatUserRoom(memberId)).emit("chatInboxUpdated", {
                inbox,
                lastMessage: result.message,
                commonId: result.commonId,
                conversationType: ConversationType.GROUP,
            });
        }
        return;
    }

    client.emit("chatMessage", result.message);
    io.to(result.commonId).emit("chatMessage", result.message);
    if (result.peerInbox) {
        io.to(chatUserRoom(result.peerId)).emit("chatInboxUpdated", {
            inbox: result.peerInbox,
            lastMessage: result.message,
            commonId: result.commonId,
            conversationType: ConversationType.DIRECT,
        });
    }
};

export const chatHandler = (userId: string, io: Server, client: Socket) => {
    // Personal room for inbox list pushes
    client.join(chatUserRoom(userId));

    // Auto-join all active group rooms so live messages reach members without opening the thread
    void (async () => {
        try {
            const groupRooms = await chatService.getActiveGroupCommonIdsForUser(userId);
            for (const room of groupRooms) {
                client.join(room);
            }
        } catch (error) {
            console.error("Failed to auto-join group chat rooms:", error);
        }
    })();

    client.on("joinChat", async (data: { commonId?: string }) => {
        try {
            const parsed = parseChatPayload(chatCommonIdSchema, data);
            if (parsed.success === false) {
                emitError(client, "joinChat", parsed.error);
                return;
            }
            // Only members may join a conversation's live room. Without this check anyone could
            // join any room by name, including another person's private "user:<id>" room.
            // A refused join is ignored quietly: the apps only join conversations they already have.
            if (!(await chatService.isConversationMember(userId, parsed.data.commonId))) return;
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
            // Groups stay joined for live delivery; leaveChat is UI focus only for 1:1.
            if (isGroupCommonId(parsed.data.commonId)) return;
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

    client.on("chatGroupEligibleContacts", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatGroupEligibleContacts", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatGroupEligibleContactsSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatGroupEligibleContacts", parsed.error);
                return;
            }
            const result = await chatService.getGroupEligibleContacts(actor, parsed.data);
            client.emit("chatGroupEligibleContacts", result);
        } catch (err) {
            emitError(client, "chatGroupEligibleContacts", errorCode(err));
        }
    });

    client.on("chatCreateGroup", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatCreateGroup", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatCreateGroupSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatCreateGroup", parsed.error);
                return;
            }
            const result = await chatService.createGroup(actor, {
                name: parsed.data.name,
                description: parsed.data.description,
                image: parsed.data.image,
                memberIds: parsed.data.memberIds,
            });
            for (const memberId of result.memberIds) {
                await joinUserSocketsToRoom(io, memberId, result.commonId);
            }
            for (const row of result.inboxRows) {
                io.to(chatUserRoom(row.from)).emit("chatGroupCreated", {
                    group: result.group,
                    commonId: result.commonId,
                    inbox: row,
                });
                io.to(chatUserRoom(row.from)).emit("chatInboxUpdated", {
                    inbox: row,
                    commonId: result.commonId,
                    conversationType: ConversationType.GROUP,
                    group: result.group,
                });
            }
        } catch (err) {
            emitError(client, "chatCreateGroup", errorCode(err));
        }
    });

    client.on("chatGetGroupMembers", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatGetGroupMembers", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatCommonIdSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatGetGroupMembers", parsed.error);
                return;
            }
            const result = await chatService.getGroupMembers(actor, parsed.data.commonId);
            client.emit("chatGroupMembers", result);
        } catch (err) {
            emitError(client, "chatGetGroupMembers", errorCode(err));
        }
    });

    client.on("chatUpdateGroup", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatUpdateGroup", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatUpdateGroupSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatUpdateGroup", parsed.error);
                return;
            }
            const result = await chatService.updateGroup(actor, {
                commonId: parsed.data.commonId,
                name: parsed.data.name,
                description: parsed.data.description,
                image: parsed.data.image,
            });
            io.to(result.commonId).emit("chatGroupUpdated", {
                group: result.group,
                commonId: result.commonId,
            });
            for (const memberId of result.memberIds) {
                io.to(chatUserRoom(memberId)).emit("chatInboxUpdated", {
                    commonId: result.commonId,
                    conversationType: ConversationType.GROUP,
                    group: result.group,
                });
            }
            client.emit("chatGroupUpdated", {
                group: result.group,
                commonId: result.commonId,
                saved: true,
            });
        } catch (err) {
            emitError(client, "chatUpdateGroup", errorCode(err));
        }
    });

    client.on("chatAddGroupMembers", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatAddGroupMembers", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatAddGroupMembersSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatAddGroupMembers", parsed.error);
                return;
            }
            const result = await chatService.addGroupMembers(actor, {
                commonId: parsed.data.commonId,
                memberIds: parsed.data.memberIds,
            });
            for (const memberId of result.addedMemberIds) {
                await joinUserSocketsToRoom(io, memberId, result.commonId);
            }
            if (result.systemMessage) {
                io.to(result.commonId).emit("chatMessage", result.systemMessage);
            }
            io.to(result.commonId).emit("chatGroupMembersUpdated", {
                group: result.group,
                commonId: result.commonId,
                addedMemberIds: result.addedMemberIds,
            });
            for (const row of result.inboxRows) {
                io.to(chatUserRoom(row.from)).emit("chatInboxUpdated", {
                    inbox: row,
                    lastMessage: result.systemMessage || undefined,
                    commonId: result.commonId,
                    conversationType: ConversationType.GROUP,
                    group: result.group,
                });
            }
        } catch (err) {
            emitError(client, "chatAddGroupMembers", errorCode(err));
        }
    });

    client.on("chatRemoveGroupMember", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatRemoveGroupMember", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatRemoveGroupMemberSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatRemoveGroupMember", parsed.error);
                return;
            }
            const result = await chatService.removeGroupMember(actor, {
                commonId: parsed.data.commonId,
                memberId: parsed.data.memberId,
            });
            if (result.systemMessage) {
                io.to(result.commonId).emit("chatMessage", result.systemMessage);
            }
            await leaveUserSocketsFromRoom(io, result.removedMemberId, result.commonId);
            io.to(chatUserRoom(result.removedMemberId)).emit("chatGroupRemoved", {
                commonId: result.commonId,
                group: result.group,
            });
            io.to(result.commonId).emit("chatGroupMembersUpdated", {
                group: result.group,
                commonId: result.commonId,
                removedMemberId: result.removedMemberId,
            });
            if (result.systemMessage) {
                io.to(result.commonId).emit("chatInboxUpdated", {
                    lastMessage: result.systemMessage,
                    commonId: result.commonId,
                    conversationType: ConversationType.GROUP,
                    group: result.group,
                });
            }
        } catch (err) {
            emitError(client, "chatRemoveGroupMember", errorCode(err));
        }
    });

    client.on("chatLeaveGroup", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatLeaveGroup", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatCommonIdSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatLeaveGroup", parsed.error);
                return;
            }
            const result = await chatService.leaveGroup(actor, parsed.data.commonId);
            if (result.systemMessage) {
                io.to(result.commonId).emit("chatMessage", result.systemMessage);
                io.to(result.commonId).emit("chatInboxUpdated", {
                    lastMessage: result.systemMessage,
                    commonId: result.commonId,
                    conversationType: ConversationType.GROUP,
                });
            }
            await leaveUserSocketsFromRoom(io, result.leftMemberId, result.commonId);
            client.emit("chatGroupRemoved", {
                commonId: result.commonId,
                left: true,
            });
            io.to(result.commonId).emit("chatGroupMembersUpdated", {
                commonId: result.commonId,
                removedMemberId: result.leftMemberId,
            });
        } catch (err) {
            emitError(client, "chatLeaveGroup", errorCode(err));
        }
    });

    client.on("chatDeleteGroup", async (data: unknown) => {
        try {
            const actor = await loadActor(userId);
            if (!actor) {
                emitError(client, "chatDeleteGroup", "chat.not_allowed");
                return;
            }
            const parsed = parseChatPayload(chatCommonIdSchema, data);
            if (parsed.success === false) {
                emitError(client, "chatDeleteGroup", parsed.error);
                return;
            }
            const result = await chatService.deleteGroup(actor, parsed.data.commonId);
            for (const memberId of result.memberIds) {
                await leaveUserSocketsFromRoom(io, memberId, result.commonId);
                io.to(chatUserRoom(memberId)).emit("chatGroupDeleted", {
                    commonId: result.commonId,
                    groupId: result.groupId,
                });
            }
        } catch (err) {
            emitError(client, "chatDeleteGroup", errorCode(err));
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
                    latitude: messageData.latitude,
                    longitude: messageData.longitude,
                },
                replyMsgId,
            });
            emitMessageDelivery(io, client, result);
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
            if (result.conversationType === ConversationType.GROUP) {
                io.to(result.commonId).emit("chatMessageEdited", result.message);
            } else {
                client.emit("chatMessageEdited", result.message);
                io.to(result.commonId).emit("chatMessageEdited", result.message);
            }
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
                    latitude: messageData.latitude,
                    longitude: messageData.longitude,
                },
                replyMsgId,
            });
            emitMessageDelivery(io, client, result);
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
            if (result.conversationType === ConversationType.GROUP) {
                io.to(result.commonId).emit("chatMessageDeleted", result.message);
            } else {
                client.emit("chatMessageDeleted", result.message);
                io.to(result.commonId).emit("chatMessageDeleted", result.message);
            }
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
            if (result.conversationType === ConversationType.GROUP) {
                await leaveUserSocketsFromRoom(io, userId, result.commonId);
                client.emit("chatGroupRemoved", {
                    commonId: result.commonId,
                    left: true,
                });
                io.to(result.commonId).emit("chatGroupMembersUpdated", {
                    commonId: result.commonId,
                    removedMemberId: userId,
                });
            } else {
                client.emit("chatConversationDeleted", result);
                client.emit("chatInboxUpdated", { commonId: result.commonId, deleted: true });
            }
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
