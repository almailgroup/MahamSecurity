import mongoose, { Types } from "mongoose";
import { Inbox } from "../models/inboxModel";
import { Chat, ChatMediaItem, ChatMessageData } from "../models/chatModel";
import { User } from "../models/userModel";
import { MessageType, NotificationType, UserType } from "../utils/enum";
import { firebaseNotification } from "../utils/helper/notificationHelper";
import {
    buildChatCommonId,
    ensureDualInboxRows,
    getChatEditWindowMinutes,
    isWithinChatEditWindow,
    maskDeletedChatMessage,
    reconcileInboxStopIfNeeded,
    resolveChatCompanyId,
} from "../utils/helper/chatHelper";
import { canUsersChat, listChatContactUsers } from "../utils/helper/chatContactHelper";
import { CHAT_MESSAGE_MAX_LENGTH } from "../utils/validations/chat/chatValidator";

export type ChatActor = {
    _id: string;
    userType: number;
    companyId?: string | null;
};

const populatePeer = async (peerId: Types.ObjectId | string) => {
    const peer = await User.findById(peerId)
        .select("_id name email mobile profileImage userType")
        .lean();
    if (!peer) return null;
    return {
        _id: String(peer._id),
        name: peer.name ?? "",
        email: peer.email ?? "",
        mobile: peer.mobile ?? "",
        profileImage: peer.profileImage ?? null,
        userType: peer.userType,
    };
};

const lastMessageForInbox = async (commonId: string, cleanAt: Date | null) => {
    const match: Record<string, unknown> = { commonId, isDeleted: false };
    if (cleanAt) match.createdAt = { $gt: cleanAt };
    const msg = await Chat.findOne(match).sort({ createdAt: -1 }).lean();
    if (!msg) return null;
    return maskDeletedChatMessage(msg);
};

export const getContacts = async (
    actor: ChatActor,
    opts: { search?: string; page?: number; limit?: number }
) => {
    const page = opts.page && opts.page > 0 ? opts.page : 1;
    const limit = opts.limit && opts.limit > 0 ? opts.limit : 50;
    const all = await listChatContactUsers(actor, { search: opts.search });

    // Hide peers who already have an active conversation (show them under Conversations only).
    const existingPeerIds = await Inbox.find({
        from: new Types.ObjectId(actor._id),
        deletedAt: null,
    })
        .select("to")
        .lean();
    const existingSet = new Set(existingPeerIds.map((r) => String(r.to)));
    const filtered = all.filter((c) => !existingSet.has(c._id));

    const total = filtered.length;
    const data = filtered.slice((page - 1) * limit, page * limit);
    return { data, meta: { total, page, limit }, search: opts.search?.trim() || "" };
};

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const chatPushBody = (msg: string, msgType: number) => {
    if (msgType === MessageType.LOCATION) return "Location";
    if (msgType === MessageType.IMAGE) return "Photo";
    if (msgType === MessageType.VIDEO) return "Video";
    if (msgType === MessageType.AUDIO) return "Audio";
    if (msgType === MessageType.MULTIPLE) return "Media";
    const text = msg.trim();
    if (!text) return "New message";
    return text.length > 120 ? `${text.slice(0, 117)}...` : text;
};

const sendChatPush = async (params: {
    recipientId: string;
    senderId: string;
    senderName: string;
    commonId: string;
    messageId: string;
    msg: string;
    msgType: number;
}) => {
    try {
        await firebaseNotification(
            params.senderName || "New message",
            chatPushBody(params.msg, params.msgType),
            {
                notificationType: NotificationType.CHAT_MESSAGE,
                userId: params.recipientId,
                senderId: params.senderId,
                commonId: params.commonId,
                messageId: params.messageId,
                msgType: params.msgType,
            },
            params.recipientId,
            undefined,
            undefined
        );
    } catch (error) {
        console.error("Failed to send chat push notification:", error);
    }
};

export const getInbox = async (
    actor: ChatActor,
    opts: { page?: number; limit?: number; search?: string }
) => {
    const page = opts.page && opts.page > 0 ? opts.page : 1;
    const limit = opts.limit && opts.limit > 0 ? opts.limit : 20;
    const skip = (page - 1) * limit;
    const fromId = new Types.ObjectId(actor._id);
    const search = opts.search?.trim() || "";
    const listMatch: Record<string, unknown> = {
        from: fromId,
        deletedAt: null,
    };

    if (search) {
        const rx = { $regex: escapeRegex(search), $options: "i" };
        const peers = await User.find({
            isDeleted: 0,
            $or: [{ name: rx }, { email: rx }, { mobile: rx }],
        })
            .select("_id")
            .lean();
        listMatch.to = { $in: peers.map((peer) => peer._id) };
    }

    const [rows, total, unreadAgg] = await Promise.all([
        Inbox.find(listMatch)
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Inbox.countDocuments(listMatch),
        Inbox.aggregate<{ total: number }>([
            { $match: { from: fromId, deletedAt: null } },
            { $group: { _id: null, total: { $sum: "$unreadCount" } } },
        ]),
    ]);

    const data = await Promise.all(
        rows.map(async (row) => {
            const reconciled = await reconcileInboxStopIfNeeded({
                actorUserId: actor._id,
                actorUserType: actor.userType,
                inbox: row,
            });
            const peer = await populatePeer(row.to);
            const lastMessage = await lastMessageForInbox(row.commonId, row.cleanAt);
            return {
                ...row,
                _id: String(row._id),
                from: String(row.from),
                to: String(row.to),
                companyId: row.companyId ? String(row.companyId) : null,
                contextSiteId: row.contextSiteId ? String(row.contextSiteId) : null,
                isStopped: reconciled.isStopped,
                stopReason: reconciled.stopReason,
                peer,
                lastMessage,
            };
        })
    );

    const unreadTotal = Number(unreadAgg?.[0]?.total) || 0;
    return { data, meta: { total, page, limit, unreadTotal }, search };
};

export const openConversation = async (actor: ChatActor, peerId: string) => {
    const check = await canUsersChat(actor, peerId);
    if (!check.allowed || !check.peer) {
        throw Object.assign(new Error("chat.not_allowed"), { code: "chat.not_allowed" });
    }

    const companyId = await resolveChatCompanyId(actor._id, actor.userType);
    const { commonId, rows } = await ensureDualInboxRows({
        fromUserId: actor._id,
        toUserId: peerId,
        companyId,
        contextSiteId: check.contextSiteId ?? null,
    });

    const myRow = rows.find((r) => r && String(r.from) === String(actor._id));
    const peerRow = rows.find((r) => r && String(r.from) === String(peerId));

    return {
        commonId,
        peer: check.peer,
        contextSiteId: check.contextSiteId ?? null,
        isStopped: Boolean(myRow?.isStopped),
        myInbox: myRow,
        peerInbox: peerRow,
    };
};

export const getMessages = async (
    actor: ChatActor,
    opts: { commonId: string; page?: number; limit?: number }
) => {
    const inbox = await Inbox.findOne({
        commonId: opts.commonId,
        from: new Types.ObjectId(actor._id),
        deletedAt: null,
    }).lean();
    if (!inbox) {
        throw Object.assign(new Error("chat.conversation_not_found"), {
            code: "chat.conversation_not_found",
        });
    }

    const reconciled = await reconcileInboxStopIfNeeded({
        actorUserId: actor._id,
        actorUserType: actor.userType,
        inbox,
    });
    const isStopped = reconciled.isStopped;
    const stopReason = reconciled.stopReason;

    const page = opts.page && opts.page > 0 ? opts.page : 1;
    const limit = opts.limit && opts.limit > 0 ? opts.limit : 40;
    const skip = (page - 1) * limit;

    const match: Record<string, unknown> = { commonId: opts.commonId, isDeleted: false };
    if (inbox.cleanAt) match.createdAt = { $gt: inbox.cleanAt };

    const [messages, total] = await Promise.all([
        Chat.find(match).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        Chat.countDocuments(match),
    ]);

    const companyId = inbox.companyId ? String(inbox.companyId) : null;
    const editWindowMinutes = await getChatEditWindowMinutes(companyId);

    return {
        data: messages.reverse().map((m) => {
            const masked = maskDeletedChatMessage(m) as Record<string, unknown>;
            return {
                ...masked,
                _id: String(m._id),
                from: String(m.from),
                to: String(m.to),
                replyMsgId: m.replyMsgId ? String(m.replyMsgId) : null,
                replyMsg: m.replyMsg
                    ? {
                          ...(typeof m.replyMsg === "object" ? m.replyMsg : {}),
                          _id: m.replyMsgId
                              ? String(m.replyMsgId)
                              : (m.replyMsg as { _id?: unknown })?._id
                                ? String((m.replyMsg as { _id: unknown })._id)
                                : undefined,
                      }
                    : null,
                canEdit:
                    !m.isDeleted &&
                    String(m.from) === String(actor._id) &&
                    !isStopped &&
                    Number(m.messageData?.msgType) === MessageType.TEXT &&
                    m.createdAt &&
                    isWithinChatEditWindow(m.createdAt, editWindowMinutes),
            };
        }),
        meta: { total, page, limit, editWindowMinutes },
        conversation: {
            commonId: inbox.commonId,
            isStopped,
            stopReason,
            contextSiteId: inbox.contextSiteId ? String(inbox.contextSiteId) : null,
        },
    };
};

export const sendMessage = async (
    actor: ChatActor,
    opts: {
        to: string;
        commonId?: string;
        messageData: ChatMessageData & { latitude?: number | null; longitude?: number | null };
        replyMsgId?: string | null;
    }
) => {
    const peerId = String(opts.to);
    const commonId = opts.commonId || buildChatCommonId(actor._id, peerId);

    const myInbox = await Inbox.findOne({
        commonId,
        from: new Types.ObjectId(actor._id),
    }).lean();

    if (!myInbox) {
        const opened = await openConversation(actor, peerId);
        if (opened.isStopped) {
            throw Object.assign(new Error("chat.conversation_stopped"), {
                code: "chat.conversation_stopped",
            });
        }
    } else if (myInbox.isStopped) {
        throw Object.assign(new Error("chat.conversation_stopped"), {
            code: "chat.conversation_stopped",
        });
    } else if (myInbox.deletedAt) {
        await Inbox.updateOne(
            { _id: myInbox._id },
            { $set: { deletedAt: null } }
        );
    }

    const check = await canUsersChat(actor, peerId);
    if (!check.allowed) {
        throw Object.assign(new Error("chat.not_allowed"), { code: "chat.not_allowed" });
    }

    const msgType = Number(opts.messageData?.msgType);
    const msg = String(opts.messageData?.msg ?? "").trim();
    const media = Array.isArray(opts.messageData?.media) ? opts.messageData.media : [];
    if (msg.length > CHAT_MESSAGE_MAX_LENGTH) {
        throw Object.assign(new Error("chat.msg_too_long"), { code: "chat.msg_too_long" });
    }
    const latitude = Number(opts.messageData?.latitude);
    const longitude = Number(opts.messageData?.longitude);
    const isLocation = msgType === MessageType.LOCATION;
    if (
        isLocation &&
        (!Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180)
    ) {
        throw Object.assign(new Error("chat.invalid_payload"), { code: "chat.invalid_payload" });
    }
    if (!isLocation && !msg && media.length === 0) {
        throw Object.assign(new Error("chat.message_required"), { code: "chat.message_required" });
    }
    if (
        ![
            MessageType.TEXT,
            MessageType.IMAGE,
            MessageType.VIDEO,
            MessageType.AUDIO,
            MessageType.MULTIPLE,
            MessageType.LOCATION,
        ].includes(msgType)
    ) {
        throw Object.assign(new Error("chat.invalid_msg_type"), { code: "chat.invalid_msg_type" });
    }
    if (msgType === MessageType.MULTIPLE && media.length < 2) {
        throw Object.assign(new Error("chat.invalid_msg_type"), { code: "chat.invalid_msg_type" });
    }

    let replyMsg = null;
    let replyMsgId: Types.ObjectId | null = null;
    if (opts.replyMsgId && Types.ObjectId.isValid(opts.replyMsgId)) {
        const original = await Chat.findById(opts.replyMsgId).lean();
        if (original && original.commonId === commonId && !original.isDeleted) {
            replyMsgId = original._id as Types.ObjectId;
            replyMsg = {
                _id: String(original._id),
                from: String(original.from),
                messageData: original.messageData,
            };
        }
    }

    const companyId = await resolveChatCompanyId(actor._id, actor.userType);
    await ensureDualInboxRows({
        fromUserId: actor._id,
        toUserId: peerId,
        companyId,
        contextSiteId: check.contextSiteId ?? myInbox?.contextSiteId?.toString() ?? null,
    });

    const [message] = await Chat.create([
        {
            from: new Types.ObjectId(actor._id),
            to: new Types.ObjectId(peerId),
            commonId,
            messageData: {
                msg,
                msgType,
                media: media as ChatMediaItem[],
                latitude: isLocation ? latitude : null,
                longitude: isLocation ? longitude : null,
            },
            isDeleted: false,
            editAt: null,
            replyMsg,
            replyMsgId,
        },
    ]);

    await Inbox.updateOne(
        { commonId, from: new Types.ObjectId(actor._id) },
        { $set: { updatedAt: new Date(), deletedAt: null } }
    );
    await Inbox.updateOne(
        { commonId, from: new Types.ObjectId(peerId) },
        {
            $inc: { unreadCount: 1 },
            $set: { updatedAt: new Date(), deletedAt: null },
        }
    );

    const peerInbox = await Inbox.findOne({
        commonId,
        from: new Types.ObjectId(peerId),
    }).lean();

    const sender = await User.findById(actor._id).select("name").lean();
    await sendChatPush({
        recipientId: peerId,
        senderId: String(actor._id),
        senderName: sender?.name || "New message",
        commonId,
        messageId: String(message._id),
        msg,
        msgType,
    });

    const plain = message.toObject();
    return {
        message: {
            ...plain,
            _id: String(message._id),
            from: String(message.from),
            to: String(message.to),
            replyMsgId: plain.replyMsgId ? String(plain.replyMsgId) : null,
            replyMsg: plain.replyMsg
                ? {
                      ...plain.replyMsg,
                      _id: plain.replyMsgId
                          ? String(plain.replyMsgId)
                          : plain.replyMsg._id
                            ? String(plain.replyMsg._id)
                            : undefined,
                  }
                : null,
        },
        peerInbox,
        peerId,
        commonId,
    };
};

export const editMessage = async (
    actor: ChatActor,
    opts: { messageId: string; msg: string }
) => {
    const message = await Chat.findById(opts.messageId);
    if (!message || message.isDeleted) {
        throw Object.assign(new Error("chat.message_not_found"), { code: "chat.message_not_found" });
    }
    if (String(message.from) !== String(actor._id)) {
        throw Object.assign(new Error("chat.not_allowed"), { code: "chat.not_allowed" });
    }
    // Only plain text messages (msgType 1) can be edited
    if (Number(message.messageData?.msgType) !== MessageType.TEXT) {
        throw Object.assign(new Error("chat.edit_text_only"), { code: "chat.edit_text_only" });
    }

    const inbox = await Inbox.findOne({
        commonId: message.commonId,
        from: new Types.ObjectId(actor._id),
    }).lean();
    if (inbox?.isStopped) {
        throw Object.assign(new Error("chat.conversation_stopped"), {
            code: "chat.conversation_stopped",
        });
    }

    const companyId = inbox?.companyId
        ? String(inbox.companyId)
        : await resolveChatCompanyId(actor._id, actor.userType);
    const windowMinutes = await getChatEditWindowMinutes(companyId);
    if (!message.createdAt || !isWithinChatEditWindow(message.createdAt, windowMinutes)) {
        throw Object.assign(new Error("chat.edit_window_expired"), {
            code: "chat.edit_window_expired",
        });
    }

    const nextMsg = String(opts.msg ?? "").trim();
    if (nextMsg.length > CHAT_MESSAGE_MAX_LENGTH) {
        throw Object.assign(new Error("chat.msg_too_long"), { code: "chat.msg_too_long" });
    }
    if (!nextMsg) {
        throw Object.assign(new Error("chat.message_required"), { code: "chat.message_required" });
    }

    message.messageData.msg = nextMsg;
    message.editAt = new Date();
    await message.save();

    return {
        message: {
            ...message.toObject(),
            _id: String(message._id),
            from: String(message.from),
            to: String(message.to),
        },
        commonId: message.commonId,
        peerId: String(message.to),
    };
};

export const deleteMessage = async (actor: ChatActor, messageId: string) => {
    const message = await Chat.findById(messageId);
    if (!message) {
        throw Object.assign(new Error("chat.message_not_found"), { code: "chat.message_not_found" });
    }
    if (String(message.from) !== String(actor._id)) {
        throw Object.assign(new Error("chat.not_allowed"), { code: "chat.not_allowed" });
    }
    const inbox = await Inbox.findOne({
        commonId: message.commonId,
        from: new Types.ObjectId(actor._id),
    }).lean();
    if (inbox?.isStopped) {
        throw Object.assign(new Error("chat.conversation_stopped"), {
            code: "chat.conversation_stopped",
        });
    }

    message.isDeleted = true;
    await message.save();

    return {
        message: maskDeletedChatMessage({
            ...message.toObject(),
            _id: String(message._id),
            from: String(message.from),
            to: String(message.to),
        }),
        commonId: message.commonId,
        peerId: String(message.to),
    };
};

export const markRead = async (actor: ChatActor, commonId: string) => {
    const updated = await Inbox.findOneAndUpdate(
        { commonId, from: new Types.ObjectId(actor._id) },
        { $set: { unreadCount: 0, readAt: new Date() } },
        { new: true, timestamps: false }
    ).lean();
    if (!updated) {
        throw Object.assign(new Error("chat.conversation_not_found"), {
            code: "chat.conversation_not_found",
        });
    }
    return {
        commonId,
        unreadCount: 0,
        readAt: updated.readAt,
    };
};

export const clearConversation = async (actor: ChatActor, commonId: string) => {
    const updated = await Inbox.findOneAndUpdate(
        { commonId, from: new Types.ObjectId(actor._id) },
        { $set: { cleanAt: new Date(), unreadCount: 0 } },
        { new: true }
    ).lean();
    if (!updated) {
        throw Object.assign(new Error("chat.conversation_not_found"), {
            code: "chat.conversation_not_found",
        });
    }
    return { commonId, cleanAt: updated.cleanAt };
};

export const deleteConversation = async (actor: ChatActor, commonId: string) => {
    const updated = await Inbox.findOneAndUpdate(
        { commonId, from: new Types.ObjectId(actor._id) },
        { $set: { deletedAt: new Date(), unreadCount: 0 } },
        { new: true }
    ).lean();
    if (!updated) {
        throw Object.assign(new Error("chat.conversation_not_found"), {
            code: "chat.conversation_not_found",
        });
    }
    return { commonId, deletedAt: updated.deletedAt };
};
