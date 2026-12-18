import { Types } from "mongoose";
import { Inbox } from "../models/inboxModel";
import {
    Chat,
    ChatMediaItem,
    ChatMessageData,
    ChatSystemEvent,
    ChatSystemEventKind,
} from "../models/chatModel";
import { ChatGroup } from "../models/chatGroupModel";
import { User } from "../models/userModel";
import { Guard } from "../models/guardModel";
import { SiteSupervisor } from "../models/siteSupervisorModel";
import { ConversationType, MessageType, NotificationType, UserType } from "../utils/enum";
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
import {
    buildGroupCommonId,
    canCreateChatGroup,
    getActiveGroupCommonIdsForUser,
    getActiveGroupMemberIds,
    isActiveGroupMember,
    isGroupCommonId,
    listGroupEligibleContacts,
    populateGroupMeta,
    resolveCompanyIdForActor,
    validateGroupMemberIds,
} from "../utils/helper/chatGroupHelper";
import { CHAT_MESSAGE_MAX_LENGTH } from "../utils/validations/chat/chatValidator";
import { deleteImageS3BucketHelper, isS3StorageEnabled } from "../utils/helper/s3StorageHelper";

export { getActiveGroupCommonIdsForUser };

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
        siteManagementName: null as string | null,
    };
};

/** Site Management display name for Guard / Site Supervisor (used by Company inbox/contacts). */
const resolveSiteManagementNameForPeer = async (
    peerId: string,
    peerUserType: number
): Promise<string | null> => {
    if (peerUserType === UserType.GUARD) {
        const guard = await Guard.findOne({ user: new Types.ObjectId(peerId) })
            .select("siteManagementId")
            .lean();
        if (!guard?.siteManagementId) return null;
        const site = await User.findById(guard.siteManagementId).select("name").lean();
        return site?.name?.trim() || null;
    }
    if (peerUserType === UserType.SITE_SUPERVISOR) {
        const profile = await SiteSupervisor.findOne({ user: new Types.ObjectId(peerId) })
            .select("siteManagementIds")
            .lean();
        const siteIds = (profile?.siteManagementIds || [])
            .map((id) => String(id))
            .filter((id) => Types.ObjectId.isValid(id));
        if (!siteIds.length) return null;
        const sites = await User.find({
            _id: { $in: siteIds.map((id) => new Types.ObjectId(id)) },
            userType: UserType.SITE_MANAGEMENT,
            isDeleted: 0,
        })
            .select("name")
            .lean();
        const names = sites
            .map((s) => String(s.name || "").trim())
            .filter(Boolean);
        return names.length ? names.join(", ") : null;
    }
    return null;
};

const enrichPeerSiteManagementName = async <
    T extends { _id: string; userType: number; siteManagementName?: string | null },
>(
    actor: ChatActor,
    peer: T | null
): Promise<T | null> => {
    if (!peer || actor.userType !== UserType.COMPANY) return peer;
    if (
        peer.userType !== UserType.GUARD &&
        peer.userType !== UserType.SITE_SUPERVISOR
    ) {
        return peer;
    }
    const siteManagementName = await resolveSiteManagementNameForPeer(
        peer._id,
        peer.userType
    );
    return { ...peer, siteManagementName };
};

const formatSystemFallbackMsg = (
    kind: ChatSystemEventKind,
    actorName: string,
    targetNames: string[]
) => {
    const actor = actorName.trim() || "Someone";
    const targets = targetNames.map((n) => n.trim()).filter(Boolean);
    if (kind === "member_added") {
        return targets.length
            ? `${actor} added ${targets.join(", ")}`
            : `${actor} added members`;
    }
    if (kind === "member_removed") {
        return targets.length
            ? `${actor} removed ${targets[0]}`
            : `${actor} removed a member`;
    }
    return `${actor} left`;
};

/** Group members only see history after they joined (cleanAt, else inbox createdAt). */
const applyInboxHistoryCutoff = (
    match: Record<string, unknown>,
    inbox: {
        cleanAt?: Date | null;
        createdAt?: Date | null;
        conversationType?: string | null;
    }
) => {
    if (inbox.cleanAt) {
        match.createdAt = { $gt: inbox.cleanAt };
        return;
    }
    if (
        inbox.conversationType === ConversationType.GROUP &&
        inbox.createdAt
    ) {
        match.createdAt = { $gte: inbox.createdAt };
    }
};

const lastMessageForInbox = async (
    commonId: string,
    inbox: {
        cleanAt?: Date | null;
        createdAt?: Date | null;
        conversationType?: string | null;
    }
) => {
    const match: Record<string, unknown> = { commonId, isDeleted: false };
    applyInboxHistoryCutoff(match, inbox);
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

    // Hide peers who already have an active 1:1 conversation (show them under Conversations only).
    const existingPeerIds = await Inbox.find({
        from: new Types.ObjectId(actor._id),
        deletedAt: null,
        conversationType: { $ne: ConversationType.GROUP },
    })
        .select("to")
        .lean();
    const existingSet = new Set(existingPeerIds.map((r) => String(r.to)));
    const filtered = all.filter((c) => !existingSet.has(c._id));

    const total = filtered.length;
    const pageRows = filtered.slice((page - 1) * limit, page * limit);
    const data = await Promise.all(
        pageRows.map(async (contact) => {
            const enriched = await enrichPeerSiteManagementName(actor, {
                ...contact,
                siteManagementName: null as string | null,
            });
            return enriched || contact;
        })
    );
    return { data, meta: { total, page, limit }, search: opts.search?.trim() || "" };
};

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const chatPushBody = (msg: string, msgType: number) => {
    if (msgType === MessageType.LOCATION) return "Location";
    if (msgType === MessageType.IMAGE) return "Photo";
    if (msgType === MessageType.VIDEO) return "Video";
    if (msgType === MessageType.AUDIO) return "Audio";
    if (msgType === MessageType.PDF) return "PDF";
    if (msgType === MessageType.DOCUMENT) return "Document";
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
        const [peers, groups] = await Promise.all([
            User.find({
                isDeleted: 0,
                $or: [{ name: rx }, { email: rx }, { mobile: rx }],
            })
                .select("_id")
                .lean(),
            ChatGroup.find({
                isDeleted: false,
                name: rx,
            })
                .select("_id")
                .lean(),
        ]);
        listMatch.$or = [
            {
                conversationType: { $ne: ConversationType.GROUP },
                to: { $in: peers.map((peer) => peer._id) },
            },
            {
                conversationType: ConversationType.GROUP,
                to: { $in: groups.map((g) => g._id) },
            },
        ];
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
            const conversationType =
                row.conversationType === ConversationType.GROUP
                    ? ConversationType.GROUP
                    : ConversationType.DIRECT;
            const reconciled = await reconcileInboxStopIfNeeded({
                actorUserId: actor._id,
                actorUserType: actor.userType,
                inbox: row,
            });
            const peerRaw =
                conversationType === ConversationType.GROUP
                    ? null
                    : await populatePeer(row.to);
            const peer = await enrichPeerSiteManagementName(actor, peerRaw);
            const group =
                conversationType === ConversationType.GROUP
                    ? await populateGroupMeta(row.to)
                    : null;
            const lastMessage = await lastMessageForInbox(row.commonId, row);
            return {
                ...row,
                _id: String(row._id),
                from: String(row.from),
                to: String(row.to),
                conversationType,
                companyId: row.companyId ? String(row.companyId) : null,
                contextSiteId: row.contextSiteId ? String(row.contextSiteId) : null,
                isStopped: reconciled.isStopped,
                stopReason: reconciled.stopReason,
                peer,
                group,
                lastMessage,
                isGroupAdmin:
                    conversationType === ConversationType.GROUP &&
                    group?.createdBy === String(actor._id),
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

/** True when the person is a current member of the conversation (same rule as reading its messages). */
export const isConversationMember = async (userId: string, commonId: string) => {
    if (!Types.ObjectId.isValid(userId)) return false;
    const inbox = await Inbox.exists({
        commonId,
        from: new Types.ObjectId(userId),
        deletedAt: null,
    });
    return Boolean(inbox);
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

    const conversationType =
        inbox.conversationType === ConversationType.GROUP
            ? ConversationType.GROUP
            : ConversationType.DIRECT;
    const reconciled = await reconcileInboxStopIfNeeded({
        actorUserId: actor._id,
        actorUserType: actor.userType,
        inbox,
    });
    const isStopped = reconciled.isStopped;
    const stopReason = reconciled.stopReason;
    const group =
        conversationType === ConversationType.GROUP
            ? await populateGroupMeta(inbox.to)
            : null;

    const page = opts.page && opts.page > 0 ? opts.page : 1;
    const limit = opts.limit && opts.limit > 0 ? opts.limit : 40;
    const skip = (page - 1) * limit;

    const match: Record<string, unknown> = { commonId: opts.commonId, isDeleted: false };
    applyInboxHistoryCutoff(match, inbox);

    const [messages, total] = await Promise.all([
        Chat.find(match).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        Chat.countDocuments(match),
    ]);

    const companyId = inbox.companyId ? String(inbox.companyId) : null;
    const editWindowMinutes = await getChatEditWindowMinutes(companyId);

    const fromIds = [
        ...new Set(
            messages
                .flatMap((m) => {
                    const ids = [String(m.from)];
                    const replyFrom = (m.replyMsg as { from?: unknown } | null)?.from;
                    if (replyFrom) ids.push(String(replyFrom));
                    return ids;
                })
                .filter(Boolean)
        ),
    ];
    const fromUserById = new Map<string, { name: string; profileImage: string | null }>();
    if (fromIds.length) {
        const users = await User.find({ _id: { $in: fromIds } })
            .select("_id name profileImage")
            .lean();
        for (const u of users) {
            fromUserById.set(String(u._id), {
                name: u.name ?? "",
                profileImage: u.profileImage ?? null,
            });
        }
    }

    return {
        data: messages.reverse().map((m) => {
            const masked = maskDeletedChatMessage(m) as Record<string, unknown>;
            const from = String(m.from);
            const fromUser = fromUserById.get(from);
            const replyRaw =
                m.replyMsg && typeof m.replyMsg === "object"
                    ? (m.replyMsg as {
                          _id?: unknown;
                          from?: unknown;
                          fromName?: string;
                          messageData?: unknown;
                      })
                    : null;
            const replyFrom = replyRaw?.from ? String(replyRaw.from) : "";
            return {
                ...masked,
                _id: String(m._id),
                from,
                to: String(m.to),
                fromName: fromUser?.name || "",
                fromProfileImage: fromUser?.profileImage ?? null,
                conversationType: m.conversationType || conversationType,
                replyMsgId: m.replyMsgId ? String(m.replyMsgId) : null,
                replyMsg: replyRaw
                    ? {
                          ...replyRaw,
                          _id: m.replyMsgId
                              ? String(m.replyMsgId)
                              : replyRaw._id
                                ? String(replyRaw._id)
                                : undefined,
                          from: replyFrom || undefined,
                          fromName:
                              replyRaw.fromName ||
                              (replyFrom ? fromUserById.get(replyFrom)?.name || "" : ""),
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
            conversationType,
            isStopped,
            stopReason,
            contextSiteId: inbox.contextSiteId ? String(inbox.contextSiteId) : null,
            group,
            isGroupAdmin:
                conversationType === ConversationType.GROUP &&
                group?.createdBy === String(actor._id),
        },
    };
};

const assertValidMessageData = (
    messageData: ChatMessageData & { latitude?: number | null; longitude?: number | null }
) => {
    const msgType = Number(messageData?.msgType);
    const msg = String(messageData?.msg ?? "").trim();
    const media = Array.isArray(messageData?.media) ? messageData.media : [];
    if (msg.length > CHAT_MESSAGE_MAX_LENGTH) {
        throw Object.assign(new Error("chat.msg_too_long"), { code: "chat.msg_too_long" });
    }
    const latitude = Number(messageData?.latitude);
    const longitude = Number(messageData?.longitude);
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
            MessageType.PDF,
            MessageType.DOCUMENT,
        ].includes(msgType)
    ) {
        throw Object.assign(new Error("chat.invalid_msg_type"), { code: "chat.invalid_msg_type" });
    }
    if (msgType === MessageType.MULTIPLE && media.length < 2) {
        throw Object.assign(new Error("chat.invalid_msg_type"), { code: "chat.invalid_msg_type" });
    }
    return { msgType, msg, media, latitude, longitude, isLocation };
};

const resolveReplySnapshot = async (commonId: string, replyMsgId?: string | null) => {
    let replyMsg = null;
    let replyId: Types.ObjectId | null = null;
    if (replyMsgId && Types.ObjectId.isValid(replyMsgId)) {
        const original = await Chat.findById(replyMsgId).lean();
        if (original && original.commonId === commonId && !original.isDeleted) {
            replyId = original._id as Types.ObjectId;
            const fromUser = await User.findById(original.from).select("name").lean();
            replyMsg = {
                _id: String(original._id),
                from: String(original.from),
                fromName: fromUser?.name || "",
                messageData: original.messageData,
            };
        }
    }
    return { replyMsg, replyMsgId: replyId };
};

const formatMessagePayload = (
    message: {
        toObject: () => Record<string, any>;
        _id: Types.ObjectId;
        from: Types.ObjectId;
        to: Types.ObjectId;
    },
    extras?: { fromName?: string; fromProfileImage?: string | null }
) => {
    const plain = message.toObject();
    return {
        ...plain,
        _id: String(message._id),
        from: String(message.from),
        to: String(message.to),
        fromName: extras?.fromName ?? "",
        fromProfileImage: extras?.fromProfileImage ?? null,
        conversationType: plain.conversationType || ConversationType.DIRECT,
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
    };
};

const createGroupSystemMessage = async (opts: {
    actorId: string;
    actorName: string;
    groupId: Types.ObjectId | string;
    commonId: string;
    kind: ChatSystemEventKind;
    targetIds?: string[];
    targetNames?: string[];
}) => {
    const targetIds = (opts.targetIds || []).map(String);
    const targetNames = opts.targetNames || [];
    const systemEvent: ChatSystemEvent = {
        kind: opts.kind,
        actorId: String(opts.actorId),
        actorName: opts.actorName || "",
        targetIds,
        targetNames,
    };
    const [message] = await Chat.create([
        {
            from: new Types.ObjectId(opts.actorId),
            to: new Types.ObjectId(String(opts.groupId)),
            commonId: opts.commonId,
            conversationType: ConversationType.GROUP,
            messageData: {
                msg: formatSystemFallbackMsg(opts.kind, opts.actorName, targetNames),
                msgType: MessageType.SYSTEM,
                media: [],
                latitude: null,
                longitude: null,
                systemEvent,
            },
            isDeleted: false,
            editAt: null,
            replyMsg: null,
            replyMsgId: null,
        },
    ]);
    await Inbox.updateMany(
        { commonId: opts.commonId, deletedAt: null },
        { $set: { updatedAt: new Date() } }
    );
    return formatMessagePayload(message, { fromName: opts.actorName || "" });
};

const sendGroupMessage = async (
    actor: ChatActor,
    opts: {
        commonId: string;
        messageData: ChatMessageData & { latitude?: number | null; longitude?: number | null };
        replyMsgId?: string | null;
    }
) => {
    const myInbox = await Inbox.findOne({
        commonId: opts.commonId,
        from: new Types.ObjectId(actor._id),
        conversationType: ConversationType.GROUP,
        deletedAt: null,
    }).lean();
    if (!myInbox) {
        throw Object.assign(new Error("chat.group_not_member"), { code: "chat.group_not_member" });
    }
    // Groups are not subject to 1:1 peer-stop reasons (e.g. USER_DELETED).
    if (myInbox.isStopped) {
        await Inbox.updateMany(
            { commonId: opts.commonId },
            { $set: { isStopped: false, stoppedAt: null, stopReason: null } }
        );
    }

    const groupId = String(myInbox.to);
    const group = await ChatGroup.findOne({ _id: groupId, isDeleted: false }).lean();
    if (!group) {
        throw Object.assign(new Error("chat.group_not_found"), { code: "chat.group_not_found" });
    }

    const { msgType, msg, media, latitude, longitude, isLocation } = assertValidMessageData(
        opts.messageData
    );
    const { replyMsg, replyMsgId } = await resolveReplySnapshot(opts.commonId, opts.replyMsgId);

    const [message] = await Chat.create([
        {
            from: new Types.ObjectId(actor._id),
            to: new Types.ObjectId(groupId),
            commonId: opts.commonId,
            conversationType: ConversationType.GROUP,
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

    const memberIds = await getActiveGroupMemberIds(groupId);
    const otherMemberIds = memberIds.filter((id) => id !== String(actor._id));

    await Inbox.updateOne(
        { commonId: opts.commonId, from: new Types.ObjectId(actor._id) },
        { $set: { updatedAt: new Date() } }
    );
    if (otherMemberIds.length) {
        await Inbox.updateMany(
            {
                commonId: opts.commonId,
                from: { $in: otherMemberIds.map((id) => new Types.ObjectId(id)) },
                deletedAt: null,
            },
            {
                $inc: { unreadCount: 1 },
                $set: { updatedAt: new Date() },
            }
        );
    }

    const memberInboxes = await Inbox.find({
        commonId: opts.commonId,
        from: { $in: otherMemberIds.map((id) => new Types.ObjectId(id)) },
        deletedAt: null,
    }).lean();

    const sender = await User.findById(actor._id).select("name profileImage").lean();
    const senderName = sender?.name || group.name || "New message";
    await Promise.all(
        otherMemberIds.map((recipientId) =>
            sendChatPush({
                recipientId,
                senderId: String(actor._id),
                senderName,
                commonId: opts.commonId,
                messageId: String(message._id),
                msg,
                msgType,
            })
        )
    );

    return {
        message: formatMessagePayload(message, {
            fromName: sender?.name || "",
            fromProfileImage: sender?.profileImage ?? null,
        }),
        conversationType: ConversationType.GROUP as string,
        memberIds,
        otherMemberIds,
        memberInboxes,
        peerInbox: null as null,
        peerId: groupId,
        commonId: opts.commonId,
        groupId,
    };
};

export const sendMessage = async (
    actor: ChatActor,
    opts: {
        to?: string;
        commonId?: string;
        messageData: ChatMessageData & { latitude?: number | null; longitude?: number | null };
        replyMsgId?: string | null;
    }
) => {
    if (opts.commonId && isGroupCommonId(opts.commonId)) {
        return sendGroupMessage(actor, {
            commonId: opts.commonId,
            messageData: opts.messageData,
            replyMsgId: opts.replyMsgId,
        });
    }

    if (opts.to && Types.ObjectId.isValid(opts.to)) {
        const groupInbox = await Inbox.findOne({
            from: new Types.ObjectId(actor._id),
            to: new Types.ObjectId(opts.to),
            conversationType: ConversationType.GROUP,
            deletedAt: null,
        }).lean();
        if (groupInbox) {
            return sendGroupMessage(actor, {
                commonId: groupInbox.commonId,
                messageData: opts.messageData,
                replyMsgId: opts.replyMsgId,
            });
        }
    }

    if (!opts.to) {
        throw Object.assign(new Error("chat.invalid_payload"), { code: "chat.invalid_payload" });
    }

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
    } else if (myInbox.conversationType === ConversationType.GROUP) {
        return sendGroupMessage(actor, {
            commonId,
            messageData: opts.messageData,
            replyMsgId: opts.replyMsgId,
        });
    } else if (myInbox.isStopped) {
        throw Object.assign(new Error("chat.conversation_stopped"), {
            code: "chat.conversation_stopped",
        });
    } else if (myInbox.deletedAt) {
        await Inbox.updateOne({ _id: myInbox._id }, { $set: { deletedAt: null } });
    }

    const check = await canUsersChat(actor, peerId);
    if (!check.allowed) {
        throw Object.assign(new Error("chat.not_allowed"), { code: "chat.not_allowed" });
    }

    const { msgType, msg, media, latitude, longitude, isLocation } = assertValidMessageData(
        opts.messageData
    );
    const { replyMsg, replyMsgId } = await resolveReplySnapshot(commonId, opts.replyMsgId);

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
            conversationType: ConversationType.DIRECT,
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

    const sender = await User.findById(actor._id).select("name profileImage").lean();
    await sendChatPush({
        recipientId: peerId,
        senderId: String(actor._id),
        senderName: sender?.name || "New message",
        commonId,
        messageId: String(message._id),
        msg,
        msgType,
    });

    return {
        message: formatMessagePayload(message, {
            fromName: sender?.name || "",
            fromProfileImage: sender?.profileImage ?? null,
        }),
        conversationType: ConversationType.DIRECT as string,
        memberIds: [] as string[],
        otherMemberIds: [] as string[],
        memberInboxes: [] as any[],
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
            conversationType: message.conversationType || ConversationType.DIRECT,
        },
        commonId: message.commonId,
        peerId: String(message.to),
        conversationType: message.conversationType || ConversationType.DIRECT,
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
            conversationType: message.conversationType || ConversationType.DIRECT,
        }),
        commonId: message.commonId,
        peerId: String(message.to),
        conversationType: message.conversationType || ConversationType.DIRECT,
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
    if (isGroupCommonId(commonId)) {
        return leaveGroup(actor, commonId);
    }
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
    return { commonId, deletedAt: updated.deletedAt, conversationType: ConversationType.DIRECT };
};

const loadGroupByCommonId = async (commonId: string) => {
    const group = await ChatGroup.findOne({ commonId, isDeleted: false }).lean();
    if (!group) {
        throw Object.assign(new Error("chat.group_not_found"), { code: "chat.group_not_found" });
    }
    return group;
};

const assertGroupAdminMember = async (actor: ChatActor, group: { _id: Types.ObjectId; createdBy: Types.ObjectId }) => {
    if (String(group.createdBy) !== String(actor._id)) {
        throw Object.assign(new Error("chat.group_not_admin"), { code: "chat.group_not_admin" });
    }
    const member = await isActiveGroupMember(group._id, actor._id);
    if (!member) {
        throw Object.assign(new Error("chat.group_not_member"), { code: "chat.group_not_member" });
    }
};

export const getGroupEligibleContacts = async (
    actor: ChatActor,
    opts: { search?: string; page?: number; limit?: number; excludeIds?: string[] }
) => {
    if (!canCreateChatGroup(actor.userType)) {
        throw Object.assign(new Error("chat.group_create_not_allowed"), {
            code: "chat.group_create_not_allowed",
        });
    }
    const page = opts.page && opts.page > 0 ? opts.page : 1;
    const limit = opts.limit && opts.limit > 0 ? opts.limit : 50;
    const all = await listGroupEligibleContacts(actor, {
        search: opts.search,
        excludeIds: opts.excludeIds,
    });
    const total = all.length;
    const pageRows = all.slice((page - 1) * limit, page * limit);
    const data = await Promise.all(
        pageRows.map(async (contact) => {
            const enriched = await enrichPeerSiteManagementName(actor, {
                ...contact,
                siteManagementName: null as string | null,
            });
            return enriched || contact;
        })
    );
    return { data, meta: { total, page, limit }, search: opts.search?.trim() || "" };
};

export const createGroup = async (
    actor: ChatActor,
    opts: {
        name: string;
        description?: string | null;
        image?: string | null;
        memberIds: string[];
    }
) => {
    if (!canCreateChatGroup(actor.userType)) {
        throw Object.assign(new Error("chat.group_create_not_allowed"), {
            code: "chat.group_create_not_allowed",
        });
    }
    const name = String(opts.name || "").trim();
    if (!name) {
        throw Object.assign(new Error("chat.group_name_required"), {
            code: "chat.group_name_required",
        });
    }
    if (name.length < 3) {
        throw Object.assign(new Error("chat.group_name_min"), {
            code: "chat.group_name_min",
        });
    }
    if (name.length > 100) {
        throw Object.assign(new Error("chat.group_name_max"), {
            code: "chat.group_name_max",
        });
    }

    const validated = await validateGroupMemberIds(actor, opts.memberIds);
    if (validated.ok === false) {
        throw Object.assign(new Error(validated.code), { code: validated.code });
    }

    const companyId = resolveCompanyIdForActor(actor);
    const groupOid = new Types.ObjectId();
    const commonId = buildGroupCommonId(groupOid);

    await ChatGroup.create([
        {
            _id: groupOid,
            name,
            description: opts.description?.trim() || null,
            image: opts.image?.trim() || null,
            createdBy: new Types.ObjectId(actor._id),
            companyId: companyId ? new Types.ObjectId(companyId) : null,
            commonId,
            isDeleted: false,
        },
    ]);

    const allMemberIds = [String(actor._id), ...validated.members.map((m) => m._id)];
    const uniqueMemberIds = [...new Set(allMemberIds)];
    const now = new Date();
    await Inbox.insertMany(
        uniqueMemberIds.map((memberId) => ({
            from: new Types.ObjectId(memberId),
            to: groupOid,
            companyId: companyId ? new Types.ObjectId(companyId) : null,
            commonId,
            conversationType: ConversationType.GROUP,
            cleanAt: null as Date | null,
            deletedAt: null as Date | null,
            readAt: null as Date | null,
            unreadCount: 0,
            contextSiteId: null as Types.ObjectId | null,
            isStopped: false,
            stoppedAt: null as Date | null,
            stopReason: null as string | null,
            createdAt: now,
            updatedAt: now,
        }))
    );

    const groupMeta = await populateGroupMeta(groupOid);
    const inboxRows = await Inbox.find({
        commonId,
        deletedAt: null,
    }).lean();

    return {
        group: groupMeta,
        commonId,
        memberIds: uniqueMemberIds,
        inboxRows: inboxRows.map((row) => ({
            ...row,
            _id: String(row._id),
            from: String(row.from),
            to: String(row.to),
            companyId: row.companyId ? String(row.companyId) : null,
            conversationType: ConversationType.GROUP,
        })),
    };
};

export const updateGroup = async (
    actor: ChatActor,
    opts: {
        commonId: string;
        name: string;
        description?: string | null;
        image?: string | null;
    }
) => {
    const group = await loadGroupByCommonId(opts.commonId);
    await assertGroupAdminMember(actor, group);

    const name = String(opts.name || "").trim();
    if (!name) {
        throw Object.assign(new Error("chat.group_name_required"), {
            code: "chat.group_name_required",
        });
    }
    if (name.length < 3) {
        throw Object.assign(new Error("chat.group_name_min"), {
            code: "chat.group_name_min",
        });
    }
    if (name.length > 100) {
        throw Object.assign(new Error("chat.group_name_max"), {
            code: "chat.group_name_max",
        });
    }

    const nextDescription =
        opts.description === undefined
            ? group.description ?? null
            : String(opts.description || "").trim() || null;
    const nextImage =
        opts.image === undefined ? group.image ?? null : String(opts.image || "").trim() || null;

    await ChatGroup.updateOne(
        { _id: group._id },
        {
            $set: {
                name,
                description: nextDescription,
                image: nextImage,
            },
        }
    );

    const groupMeta = await populateGroupMeta(group._id);
    const memberIds = await getActiveGroupMemberIds(group._id);
    return {
        group: groupMeta,
        commonId: group.commonId,
        memberIds,
    };
};

export const addGroupMembers = async (
    actor: ChatActor,
    opts: { commonId: string; memberIds: string[] }
) => {
    const group = await loadGroupByCommonId(opts.commonId);
    await assertGroupAdminMember(actor, group);

    const existingIds = await getActiveGroupMemberIds(group._id);
    const toAdd = opts.memberIds.filter((id) => !existingIds.includes(String(id)));
    if (!toAdd.length) {
        const groupMeta = await populateGroupMeta(group._id);
        return {
            group: groupMeta,
            commonId: group.commonId,
            addedMemberIds: [] as string[],
            systemMessage: null as null,
            inboxRows: [] as any[],
        };
    }

    const validated = await validateGroupMemberIds(actor, toAdd);
    if (validated.ok === false) {
        throw Object.assign(new Error(validated.code), { code: validated.code });
    }

    const now = new Date();
    const addedMemberIds = validated.members.map((m) => m._id);
    const ops = [];
    for (const memberId of addedMemberIds) {
        const existing = await Inbox.findOne({
            commonId: group.commonId,
            from: new Types.ObjectId(memberId),
        });
        if (existing) {
            // Rejoined members only see messages after this join.
            existing.deletedAt = null;
            existing.conversationType = ConversationType.GROUP;
            existing.to = group._id as Types.ObjectId;
            existing.cleanAt = now;
            existing.unreadCount = 0;
            existing.isStopped = false;
            existing.stoppedAt = null;
            existing.stopReason = null;
            existing.updatedAt = now;
            await existing.save();
            ops.push(existing.toObject());
        } else {
            const [row] = await Inbox.create([
                {
                    from: new Types.ObjectId(memberId),
                    to: group._id,
                    companyId: group.companyId,
                    commonId: group.commonId,
                    conversationType: ConversationType.GROUP,
                    // Only history after join (same as clear-chat cutoff).
                    cleanAt: now,
                    unreadCount: 0,
                    deletedAt: null,
                },
            ]);
            ops.push(row.toObject());
        }
    }

    const actorUser = await User.findById(actor._id).select("name").lean();
    const actorName = actorUser?.name || "";
    const targetNames = validated.members.map((m) => m.name || "");
    const systemMessage = await createGroupSystemMessage({
        actorId: actor._id,
        actorName,
        groupId: group._id,
        commonId: group.commonId,
        kind: "member_added",
        targetIds: addedMemberIds,
        targetNames,
    });

    const groupMeta = await populateGroupMeta(group._id);
    return {
        group: groupMeta,
        commonId: group.commonId,
        addedMemberIds,
        systemMessage,
        inboxRows: ops.map((row) => ({
            ...row,
            _id: String(row._id),
            from: String(row.from),
            to: String(row.to),
            companyId: row.companyId ? String(row.companyId) : null,
            conversationType: ConversationType.GROUP,
        })),
    };
};

export const removeGroupMember = async (
    actor: ChatActor,
    opts: { commonId: string; memberId: string }
) => {
    const group = await loadGroupByCommonId(opts.commonId);
    await assertGroupAdminMember(actor, group);

    const memberId = String(opts.memberId);
    if (memberId === String(group.createdBy)) {
        throw Object.assign(new Error("chat.group_cannot_remove_admin"), {
            code: "chat.group_cannot_remove_admin",
        });
    }
    if (!(await isActiveGroupMember(group._id, memberId))) {
        throw Object.assign(new Error("chat.group_not_member"), { code: "chat.group_not_member" });
    }

    const [actorUser, targetUser] = await Promise.all([
        User.findById(actor._id).select("name").lean(),
        User.findById(memberId).select("name").lean(),
    ]);
    const systemMessage = await createGroupSystemMessage({
        actorId: actor._id,
        actorName: actorUser?.name || "",
        groupId: group._id,
        commonId: group.commonId,
        kind: "member_removed",
        targetIds: [memberId],
        targetNames: [targetUser?.name || ""],
    });

    await Inbox.updateOne(
        {
            commonId: group.commonId,
            from: new Types.ObjectId(memberId),
            conversationType: ConversationType.GROUP,
        },
        { $set: { deletedAt: new Date(), unreadCount: 0 } }
    );

    const groupMeta = await populateGroupMeta(group._id);
    return {
        group: groupMeta,
        commonId: group.commonId,
        removedMemberId: memberId,
        systemMessage,
    };
};

export const leaveGroup = async (actor: ChatActor, commonId: string) => {
    const group = await loadGroupByCommonId(commonId);
    if (String(group.createdBy) === String(actor._id)) {
        throw Object.assign(new Error("chat.group_admin_cannot_leave"), {
            code: "chat.group_admin_cannot_leave",
        });
    }
    if (!(await isActiveGroupMember(group._id, actor._id))) {
        throw Object.assign(new Error("chat.group_not_member"), { code: "chat.group_not_member" });
    }

    const actorUser = await User.findById(actor._id).select("name").lean();
    const systemMessage = await createGroupSystemMessage({
        actorId: actor._id,
        actorName: actorUser?.name || "",
        groupId: group._id,
        commonId,
        kind: "member_left",
        targetIds: [String(actor._id)],
        targetNames: [actorUser?.name || ""],
    });

    const updated = await Inbox.findOneAndUpdate(
        {
            commonId,
            from: new Types.ObjectId(actor._id),
            conversationType: ConversationType.GROUP,
        },
        { $set: { deletedAt: new Date(), unreadCount: 0 } },
        { new: true }
    ).lean();

    return {
        commonId,
        groupId: String(group._id),
        deletedAt: updated?.deletedAt ?? new Date(),
        conversationType: ConversationType.GROUP,
        leftMemberId: String(actor._id),
        systemMessage,
    };
};

const addStoredUploadKey = (keys: Set<string>, value: unknown) => {
    if (typeof value !== "string") return;
    const key = value.trim().split("?")[0].replace(/^\/+/, "");
    if (!key || key.includes("..") || /^(https?:|blob:|file:)/i.test(key)) return;
    keys.add(key);
};

/** `chat/{id}/file.webp` -> `chat/{id}/thumbnail/file.webp`. */
const siblingThumbnailKey = (s3Key: string) => {
    if (!s3Key || s3Key.includes("/thumbnail/")) return null;
    if (!/\.(jpe?g|png|gif|webp|bmp|heic|mp4|webm|mov|mkv|avi)$/i.test(s3Key)) return null;
    const parts = s3Key.split("/").filter(Boolean);
    const file = parts.pop();
    if (!file) return null;
    const dot = file.lastIndexOf(".");
    const base = dot > 0 ? file.slice(0, dot) : file;
    const parent = parts.filter((part) => part !== "thumbnail").join("/");
    return parent ? `${parent}/thumbnail/${base}.webp` : `thumbnail/${base}.webp`;
};

const collectMediaKeys = (keys: Set<string>, media: unknown) => {
    if (!Array.isArray(media)) return;
    for (const item of media) {
        if (!item || typeof item !== "object") continue;
        const record = item as { media?: unknown; thumbnail?: unknown };
        addStoredUploadKey(keys, record.media);
        addStoredUploadKey(keys, record.thumbnail);
        if (typeof record.media === "string") {
            const thumb = siblingThumbnailKey(record.media.trim().split("?")[0].replace(/^\/+/, ""));
            if (thumb) keys.add(thumb);
        }
    }
};

const collectGroupUploadKeys = async (commonId: string, groupImage?: string | null) => {
    const keys = new Set<string>();
    addStoredUploadKey(keys, groupImage);
    if (typeof groupImage === "string") {
        const thumb = siblingThumbnailKey(groupImage.trim().split("?")[0].replace(/^\/+/, ""));
        if (thumb) keys.add(thumb);
    }
    const messages = await Chat.find({ commonId }).select("messageData.media replyMsg").lean();
    for (const message of messages) {
        collectMediaKeys(keys, message.messageData?.media);
        const reply = message.replyMsg as { messageData?: { media?: unknown } } | null;
        collectMediaKeys(keys, reply?.messageData?.media);
    }
    return [...keys];
};

const deleteStoredUploads = async (fileKeys: string[]) => {
    if (!fileKeys.length || !isS3StorageEnabled()) return;
    const chunkSize = 25;
    for (let index = 0; index < fileKeys.length; index += chunkSize) {
        const chunk = fileKeys.slice(index, index + chunkSize);
        await Promise.all(
            chunk.map(async (fileKey) => {
                try {
                    await deleteImageS3BucketHelper({ fileKey });
                } catch (error) {
                    console.error("[deleteGroup] Failed to delete S3 object:", fileKey, error);
                }
            })
        );
    }
};

export const deleteGroup = async (actor: ChatActor, commonId: string) => {
    const group = await loadGroupByCommonId(commonId);
    await assertGroupAdminMember(actor, group);

    const memberIds = await getActiveGroupMemberIds(group._id);
    const uploadKeys = await collectGroupUploadKeys(commonId, group.image);
    const now = new Date();
    await ChatGroup.updateOne({ _id: group._id }, { $set: { isDeleted: true } });
    await Inbox.updateMany(
        { commonId, conversationType: ConversationType.GROUP },
        { $set: { deletedAt: now, unreadCount: 0 } }
    );
    await deleteStoredUploads(uploadKeys);

    return {
        commonId,
        groupId: String(group._id),
        memberIds,
        deletedAt: now,
        conversationType: ConversationType.GROUP,
    };
};

export const getGroupMembers = async (actor: ChatActor, commonId: string) => {
    const group = await loadGroupByCommonId(commonId);
    if (!(await isActiveGroupMember(group._id, actor._id))) {
        throw Object.assign(new Error("chat.group_not_member"), { code: "chat.group_not_member" });
    }
    const memberIds = await getActiveGroupMemberIds(group._id);
    const users = await User.find({
        _id: { $in: memberIds.map((id) => new Types.ObjectId(id)) },
        isDeleted: 0,
    })
        .select("_id name email mobile profileImage userType")
        .lean();
    const groupMeta = await populateGroupMeta(group._id);
    return {
        group: groupMeta,
        commonId,
        members: users.map((u) => ({
            _id: String(u._id),
            name: u.name ?? "",
            email: u.email ?? "",
            mobile: u.mobile ?? "",
            profileImage: u.profileImage ?? null,
            userType: u.userType,
            isAdmin: String(u._id) === String(group.createdBy),
        })),
        isGroupAdmin: String(group.createdBy) === String(actor._id),
    };
};
