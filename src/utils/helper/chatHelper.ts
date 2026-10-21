import { Types } from "mongoose";
import { Server } from "socket.io";
import { AdminSetting } from "../../models/adminSettingModel";
import { Inbox } from "../../models/inboxModel";
import { ChatDoc } from "../../models/chatModel";
import { User } from "../../models/userModel";
import {
    ChatStopReason,
    ConversationType,
    DEFAULT_CHAT_MESSAGE_EDIT_WINDOW_MINUTES,
    UserType,
} from "../enum";
export const chatUserRoom = (userId: string | Types.ObjectId) => `user:${String(userId)}`;

const isGroupInboxCommonId = (commonId?: string | null) =>
    Boolean(commonId && String(commonId).startsWith("group_"));

/** Join all active sockets for a user into a conversation/group room. */
export const joinUserSocketsToRoom = async (
    io: Server,
    userId: string | Types.ObjectId,
    room: string
) => {
    try {
        await io.in(chatUserRoom(userId)).socketsJoin(room);
    } catch (error) {
        console.error("joinUserSocketsToRoom failed:", error);
    }
};

/** Leave a conversation/group room for all of a user's active sockets. */
export const leaveUserSocketsFromRoom = async (
    io: Server,
    userId: string | Types.ObjectId,
    room: string
) => {
    try {
        await io.in(chatUserRoom(userId)).socketsLeave(room);
    } catch (error) {
        console.error("leaveUserSocketsFromRoom failed:", error);
    }
};

/** Stable conversation id regardless of who starts. */
export const buildChatCommonId = (
    userA: string | Types.ObjectId,
    userB: string | Types.ObjectId
): string => {
    const a = String(userA);
    const b = String(userB);
    return a < b ? `${a}_${b}` : `${b}_${a}`;
};

export const resolveChatCompanyId = async (
    userId: string | Types.ObjectId,
    userType: number
): Promise<string | null> => {
    const user = await User.findById(userId).select("companyId userType").lean();
    if (!user) return null;
    if (userType === UserType.COMPANY) {
        return String(user._id);
    }
    return user.companyId ? String(user.companyId) : null;
};

/** Admin-global chat edit window (not company-scoped). */
export const getChatEditWindowMinutes = async (_companyId?: string | null): Promise<number> => {
    const setting = await AdminSetting.findOne({})
        .select("chatMessageEditWindowMinutes")
        .lean();
    const minutes = setting?.chatMessageEditWindowMinutes;
    return typeof minutes === "number" && minutes > 0
        ? minutes
        : DEFAULT_CHAT_MESSAGE_EDIT_WINDOW_MINUTES;
};

export const isWithinChatEditWindow = (createdAt: Date, windowMinutes: number): boolean => {
    const elapsedMs = Date.now() - new Date(createdAt).getTime();
    return elapsedMs <= windowMinutes * 60 * 1000;
};

export const maskDeletedChatMessage = (message: ChatDoc | Record<string, unknown>) => {
    const doc = typeof (message as any).toObject === "function" ? (message as any).toObject() : { ...message };
    if (doc.isDeleted) {
        return {
            ...doc,
            messageData: {
                msg: "",
                msgType: doc.messageData?.msgType ?? 1,
                media: [],
            },
        };
    }
    return doc;
};

export type StoppedConversationNotify = {
    commonId: string;
    /** Kept for socket emit compatibility (participant A). */
    guardId: string;
    /** Kept for socket emit compatibility (participant B). */
    peerId: string;
    contextSiteId: string | null;
    stopReason: string;
};

const stopInboxCommonIds = async (
    commonIds: string[],
    stopReason: ChatStopReason | string,
    sampleRows: Array<{
        commonId: string;
        from: Types.ObjectId;
        to: Types.ObjectId;
        contextSiteId?: Types.ObjectId | null;
    }>
): Promise<StoppedConversationNotify[]> => {
    if (!commonIds.length) return [];
    const now = new Date();
    await Inbox.updateMany(
        { commonId: { $in: commonIds }, isStopped: false },
        {
            $set: {
                isStopped: true,
                stoppedAt: now,
                stopReason,
            },
        }
    );

    const notifies: StoppedConversationNotify[] = [];
    for (const commonId of commonIds) {
        const sample = sampleRows.find((r) => r.commonId === commonId);
        if (!sample) continue;
        notifies.push({
            commonId,
            guardId: String(sample.from),
            peerId: String(sample.to),
            contextSiteId: sample.contextSiteId ? String(sample.contextSiteId) : null,
            stopReason,
        });
    }
    return notifies;
};

/**
 * Stop open Guard↔SM/SS inbox threads when the guard leaves a site.
 * Returns notify payloads for socket emit.
 */
export const stopGuardSiteScopedConversations = async (params: {
    guardUserId: string;
    previousSiteId?: string | null;
    newSiteId?: string | null;
}): Promise<StoppedConversationNotify[]> => {
    const guardId = String(params.guardUserId);
    const newSiteId = params.newSiteId ? String(params.newSiteId) : null;

    const guardInboxQuery: Record<string, unknown> = {
        isStopped: false,
        deletedAt: null,
        contextSiteId: { $ne: null },
        $or: [{ from: new Types.ObjectId(guardId) }, { to: new Types.ObjectId(guardId) }],
    };

    if (newSiteId) {
        guardInboxQuery.contextSiteId = { $ne: new Types.ObjectId(newSiteId) };
    }

    const rows = await Inbox.find(guardInboxQuery).lean();
    if (!rows.length) return [];

    const commonIds = [...new Set(rows.map((r) => r.commonId))];
    return stopInboxCommonIds(commonIds, ChatStopReason.GUARD_SITE_CHANGED, rows);
};

/**
 * Stop chats when a Site Supervisor is removed from one or more Site Management sites.
 * - Direct SM ↔ SS threads for removed sites
 * - Site-scoped threads (e.g. Guard ↔ SS) with matching contextSiteId
 * - SS ↔ SS threads only when they no longer share any assigned site
 */
export const stopSiteSupervisorUnassignedConversations = async (params: {
    siteSupervisorUserId: string;
    removedSiteManagementIds: string[];
}): Promise<StoppedConversationNotify[]> => {
    const ssId = String(params.siteSupervisorUserId);
    const removedSiteIds = [...new Set(params.removedSiteManagementIds.map(String))].filter(
        (id) => Types.ObjectId.isValid(id)
    );
    if (!removedSiteIds.length) return [];

    const ssOid = new Types.ObjectId(ssId);
    const siteOids = removedSiteIds.map((id) => new Types.ObjectId(id));

    // Include soft-deleted inbox sides so both participants get stopped.
    const rows = await Inbox.find({
        isStopped: false,
        $or: [
            // Direct SM ↔ SS conversation for a removed site
            {
                $or: siteOids.flatMap((siteOid) => [
                    { from: ssOid, to: siteOid },
                    { from: siteOid, to: ssOid },
                ]),
            },
            // Site-scoped threads (Guard↔SS etc.) tied to removed SM site
            {
                contextSiteId: { $in: siteOids },
                $or: [{ from: ssOid }, { to: ssOid }],
            },
        ],
    }).lean();

    if (!rows.length) return [];

    const candidatePeerIds = [
        ...new Set(
            rows
                .map((r) => {
                    const from = String(r.from);
                    const to = String(r.to);
                    if (from === ssId) return to;
                    if (to === ssId) return from;
                    return null;
                })
                .filter((id): id is string => Boolean(id) && Types.ObjectId.isValid(id as string))
        ),
    ];
    const peerUsers = candidatePeerIds.length
        ? await User.find({
              _id: { $in: candidatePeerIds.map((id) => new Types.ObjectId(id)) },
              userType: UserType.SITE_SUPERVISOR,
          })
              .select("_id companyId")
              .lean()
        : [];
    const peerSsById = new Map(peerUsers.map((u) => [String(u._id), u]));

    const { getSharedSiteIdsBetweenSupervisors } = await import("./chatContactHelper");
    const commonIdsToStop = new Set<string>();

    for (const row of rows) {
        const from = String(row.from);
        const to = String(row.to);
        const peerId = from === ssId ? to : to === ssId ? from : null;
        if (!peerId) continue;

        const peerSs = peerSsById.get(peerId);
        if (!peerSs) {
            // Not SS↔SS (SM/Guard scoped) — keep existing stop behavior
            commonIdsToStop.add(row.commonId);
            continue;
        }

        const companyId =
            row.companyId != null
                ? String(row.companyId)
                : peerSs.companyId
                  ? String(peerSs.companyId)
                  : null;
        const shared = await getSharedSiteIdsBetweenSupervisors(ssId, peerId, companyId);
        if (!shared.length) {
            commonIdsToStop.add(row.commonId);
            continue;
        }

        // Still share other sites — retarget context instead of stopping
        const nextSiteOid = new Types.ObjectId(shared[0]);
        await Inbox.updateMany(
            { commonId: row.commonId },
            { $set: { contextSiteId: nextSiteOid } }
        );
    }

    if (!commonIdsToStop.size) return [];
    const stopRows = rows.filter((r) => commonIdsToStop.has(r.commonId));
    return stopInboxCommonIds([...commonIdsToStop], ChatStopReason.SITE_SUPERVISOR_UNASSIGNED, stopRows);
};

/** Stop every open conversation involving a user (deactivate / delete). */
export const stopAllConversationsForUser = async (params: {
    userId: string;
    stopReason: ChatStopReason | string;
}): Promise<StoppedConversationNotify[]> => {
    const userId = String(params.userId);
    if (!Types.ObjectId.isValid(userId)) return [];

    const rows = await Inbox.find({
        isStopped: false,
        deletedAt: null,
        $or: [
            { from: new Types.ObjectId(userId) },
            { to: new Types.ObjectId(userId) },
        ],
    }).lean();

    if (!rows.length) return [];

    // Groups: only remove this user's membership — do not stop the group for everyone.
    const groupRows = rows.filter(
        (r) =>
            r.conversationType === ConversationType.GROUP ||
            isGroupInboxCommonId(r.commonId)
    );
    if (groupRows.length) {
        const now = new Date();
        await Inbox.updateMany(
            {
                _id: { $in: groupRows.map((r) => r._id) },
                from: new Types.ObjectId(userId),
            },
            { $set: { deletedAt: now, unreadCount: 0 } }
        );
    }

    const directRows = rows.filter(
        (r) =>
            r.conversationType !== ConversationType.GROUP &&
            !isGroupInboxCommonId(r.commonId)
    );
    if (!directRows.length) return [];
    const commonIds = [...new Set(directRows.map((r) => r.commonId))];
    return stopInboxCommonIds(commonIds, params.stopReason, directRows);
};

const RESUMABLE_STOP_REASONS = new Set<string>([
    ChatStopReason.SITE_SUPERVISOR_UNASSIGNED,
    ChatStopReason.GUARD_SITE_CHANGED,
    ChatStopReason.USER_DEACTIVATED,
]);

const resumeInboxCommonIds = async (
    commonIds: string[],
    sampleRows: Array<{
        commonId: string;
        from: Types.ObjectId;
        to: Types.ObjectId;
        contextSiteId?: Types.ObjectId | null;
    }>
): Promise<StoppedConversationNotify[]> => {
    if (!commonIds.length) return [];
    await Inbox.updateMany(
        { commonId: { $in: commonIds }, isStopped: true },
        {
            $set: {
                isStopped: false,
                stoppedAt: null,
                stopReason: null,
            },
        }
    );

    const notifies: StoppedConversationNotify[] = [];
    for (const commonId of commonIds) {
        const sample = sampleRows.find((r) => r.commonId === commonId);
        if (!sample) continue;
        notifies.push({
            commonId,
            guardId: String(sample.from),
            peerId: String(sample.to),
            contextSiteId: sample.contextSiteId ? String(sample.contextSiteId) : null,
            stopReason: "",
        });
    }
    return notifies;
};

/** Resume chats stopped because this user was deactivated (after reactivation). */
export const resumeConversationsAfterUserReactivated = async (params: {
    userId: string;
}): Promise<StoppedConversationNotify[]> => {
    const userId = String(params.userId);
    if (!Types.ObjectId.isValid(userId)) return [];

    const rows = await Inbox.find({
        isStopped: true,
        stopReason: ChatStopReason.USER_DEACTIVATED,
        $or: [
            { from: new Types.ObjectId(userId) },
            { to: new Types.ObjectId(userId) },
        ],
    }).lean();

    if (!rows.length) return [];
    const commonIds = [...new Set(rows.map((r) => r.commonId))];
    return resumeInboxCommonIds(commonIds, rows);
};

/**
 * Resume chats when Site Supervisor is reassigned to Site Management site(s).
 * Only clears SITE_SUPERVISOR_UNASSIGNED stops for those sites / restored SS↔SS overlap.
 */
export const resumeSiteSupervisorReassignedConversations = async (params: {
    siteSupervisorUserId: string;
    addedSiteManagementIds: string[];
}): Promise<StoppedConversationNotify[]> => {
    const ssId = String(params.siteSupervisorUserId);
    const addedSiteIds = [...new Set(params.addedSiteManagementIds.map(String))].filter((id) =>
        Types.ObjectId.isValid(id)
    );
    if (!addedSiteIds.length) return [];

    const ssOid = new Types.ObjectId(ssId);
    const siteOids = addedSiteIds.map((id) => new Types.ObjectId(id));

    // Load all stopped threads for this SS; filter SM/Guard by site and SS↔SS by shared overlap
    const rows = await Inbox.find({
        isStopped: true,
        stopReason: ChatStopReason.SITE_SUPERVISOR_UNASSIGNED,
        $or: [{ from: ssOid }, { to: ssOid }],
    }).lean();

    if (!rows.length) return [];

    const candidatePeerIds = [
        ...new Set(
            rows
                .map((r) => {
                    const from = String(r.from);
                    const to = String(r.to);
                    if (from === ssId) return to;
                    if (to === ssId) return from;
                    return null;
                })
                .filter((id): id is string => Boolean(id) && Types.ObjectId.isValid(id as string))
        ),
    ];
    const peerUsers = candidatePeerIds.length
        ? await User.find({
              _id: { $in: candidatePeerIds.map((id) => new Types.ObjectId(id)) },
          })
              .select("_id userType companyId")
              .lean()
        : [];
    const peerById = new Map(peerUsers.map((u) => [String(u._id), u]));

    const { getSharedSiteIdsBetweenSupervisors } = await import("./chatContactHelper");
    const commonIdsToResume = new Set<string>();
    const resumeRows: typeof rows = [];

    for (const row of rows) {
        const from = String(row.from);
        const to = String(row.to);
        const peerId = from === ssId ? to : to === ssId ? from : null;
        if (!peerId) continue;
        const peer = peerById.get(peerId);
        if (!peer) continue;

        if (peer.userType === UserType.SITE_SUPERVISOR) {
            const companyId =
                row.companyId != null
                    ? String(row.companyId)
                    : peer.companyId
                      ? String(peer.companyId)
                      : null;
            const shared = await getSharedSiteIdsBetweenSupervisors(ssId, peerId, companyId);
            if (!shared.length) continue;
            await Inbox.updateMany(
                { commonId: row.commonId },
                { $set: { contextSiteId: new Types.ObjectId(shared[0]) } }
            );
            if (!commonIdsToResume.has(row.commonId)) {
                commonIdsToResume.add(row.commonId);
                resumeRows.push(row);
            }
            continue;
        }

        // SM / Guard-scoped: match original site-based resume criteria
        const isDirectSmSs =
            siteOids.some((siteOid) => String(siteOid) === peerId) ||
            siteOids.some((siteOid) => String(siteOid) === from || String(siteOid) === to);
        const contextMatch =
            row.contextSiteId != null &&
            addedSiteIds.includes(String(row.contextSiteId));
        if (isDirectSmSs || contextMatch) {
            if (!commonIdsToResume.has(row.commonId)) {
                commonIdsToResume.add(row.commonId);
                resumeRows.push(row);
            }
        }
    }

    if (!commonIdsToResume.size) return [];
    return resumeInboxCommonIds([...commonIdsToResume], resumeRows);
};

/**
 * Stop or resume a conversation based on current peer relationship.
 * Reassignment / reactivation clears recoverable stops; deletion stays stopped.
 */
export const reconcileInboxStopIfNeeded = async (params: {
    actorUserId: string;
    actorUserType: number;
    inbox: {
        commonId: string;
        from: Types.ObjectId | string;
        to: Types.ObjectId | string;
        conversationType?: string | null;
        isStopped?: boolean;
        stopReason?: string | null;
        contextSiteId?: Types.ObjectId | string | null;
        companyId?: Types.ObjectId | string | null;
    };
}): Promise<{
    isStopped: boolean;
    stopReason: string | null;
    justStopped: boolean;
    justResumed: boolean;
}> => {
    // Group threads are not peer-stoppable; clear any legacy stop flags.
    if (
        params.inbox.conversationType === ConversationType.GROUP ||
        isGroupInboxCommonId(params.inbox.commonId)
    ) {
        if (params.inbox.isStopped) {
            await Inbox.updateMany(
                { commonId: params.inbox.commonId },
                { $set: { isStopped: false, stoppedAt: null, stopReason: null } }
            );
        }
        return {
            isStopped: false,
            stopReason: null,
            justStopped: false,
            justResumed: Boolean(params.inbox.isStopped),
        };
    }

    const currentStopped = Boolean(params.inbox.isStopped);
    const currentReason = params.inbox.stopReason ? String(params.inbox.stopReason) : null;

    // Deleted-user stops are permanent until a new conversation is started.
    if (currentStopped && currentReason === ChatStopReason.USER_DELETED) {
        return {
            isStopped: true,
            stopReason: currentReason,
            justStopped: false,
            justResumed: false,
        };
    }

    const peerId = String(params.inbox.to);
    const peer = await User.findById(peerId)
        .select("_id userType companyId isActive isDeleted")
        .lean();

    let neededStopReason: ChatStopReason | null = null;

    if (!peer || peer.isDeleted === 1) {
        neededStopReason = ChatStopReason.USER_DELETED;
    } else if (peer.isActive !== 1) {
        neededStopReason = ChatStopReason.USER_DEACTIVATED;
    } else {
        const aType = params.actorUserType;
        const bType = peer.userType;
        const isSmSs =
            (aType === UserType.SITE_MANAGEMENT && bType === UserType.SITE_SUPERVISOR) ||
            (aType === UserType.SITE_SUPERVISOR && bType === UserType.SITE_MANAGEMENT);

        if (isSmSs) {
            const smId =
                aType === UserType.SITE_MANAGEMENT ? String(params.actorUserId) : peerId;
            const ssId =
                aType === UserType.SITE_SUPERVISOR ? String(params.actorUserId) : peerId;
            const companyId =
                params.inbox.companyId != null
                    ? String(params.inbox.companyId)
                    : peer.companyId
                      ? String(peer.companyId)
                      : null;
            const { getSiteSupervisorAssignedSiteIds } = await import("./siteSupervisorHelper");
            const assigned = await getSiteSupervisorAssignedSiteIds(ssId, companyId);
            const stillAssigned = assigned.some((id) => String(id) === smId);
            if (!stillAssigned) {
                neededStopReason = ChatStopReason.SITE_SUPERVISOR_UNASSIGNED;
            }
        } else if (
            aType === UserType.SITE_SUPERVISOR &&
            bType === UserType.SITE_SUPERVISOR
        ) {
            const companyId =
                params.inbox.companyId != null
                    ? String(params.inbox.companyId)
                    : peer.companyId
                      ? String(peer.companyId)
                      : null;
            const { resolveSsSsContextSiteId } = await import("./chatContactHelper");
            const contextSiteId = await resolveSsSsContextSiteId(
                { _id: String(params.actorUserId), userType: aType },
                { _id: peerId, userType: bType },
                companyId
            );
            if (!contextSiteId) {
                neededStopReason = ChatStopReason.SITE_SUPERVISOR_UNASSIGNED;
            } else if (
                params.inbox.contextSiteId &&
                String(params.inbox.contextSiteId) !== contextSiteId
            ) {
                await Inbox.updateMany(
                    { commonId: params.inbox.commonId },
                    { $set: { contextSiteId: new Types.ObjectId(contextSiteId) } }
                );
            }
        } else if (
            (aType === UserType.GUARD &&
                [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(bType)) ||
            (bType === UserType.GUARD &&
                [UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(aType))
        ) {
            const { resolveGuardSmSsContextSiteId } = await import("./chatContactHelper");
            const contextSiteId = await resolveGuardSmSsContextSiteId(
                { _id: String(params.actorUserId), userType: aType },
                { _id: peerId, userType: bType }
            );
            const storedSite = params.inbox.contextSiteId
                ? String(params.inbox.contextSiteId)
                : null;
            if (!contextSiteId || (storedSite && storedSite !== contextSiteId)) {
                if (
                    (aType === UserType.SITE_SUPERVISOR || bType === UserType.SITE_SUPERVISOR) &&
                    storedSite &&
                    !contextSiteId
                ) {
                    neededStopReason = ChatStopReason.SITE_SUPERVISOR_UNASSIGNED;
                } else {
                    neededStopReason = ChatStopReason.GUARD_SITE_CHANGED;
                }
            }
        }
    }

    const sample = [
        {
            commonId: params.inbox.commonId,
            from: new Types.ObjectId(String(params.inbox.from)),
            to: new Types.ObjectId(String(params.inbox.to)),
            contextSiteId: params.inbox.contextSiteId
                ? new Types.ObjectId(String(params.inbox.contextSiteId))
                : null,
        },
    ];

    if (neededStopReason) {
        if (currentStopped && currentReason === neededStopReason) {
            return {
                isStopped: true,
                stopReason: neededStopReason,
                justStopped: false,
                justResumed: false,
            };
        }
        await stopInboxCommonIds([params.inbox.commonId], neededStopReason, sample);
        return {
            isStopped: true,
            stopReason: neededStopReason,
            justStopped: true,
            justResumed: false,
        };
    }

    // Relationship valid again → resume recoverable stops (or unknown/null stopReason)
    if (
        currentStopped &&
        currentReason !== ChatStopReason.USER_DELETED &&
        (!currentReason || RESUMABLE_STOP_REASONS.has(currentReason))
    ) {
        await resumeInboxCommonIds([params.inbox.commonId], sample);
        return {
            isStopped: false,
            stopReason: null,
            justStopped: false,
            justResumed: true,
        };
    }

    return {
        isStopped: false,
        stopReason: null,
        justStopped: false,
        justResumed: false,
    };
};

export const ensureDualInboxRows = async (params: {
    fromUserId: string;
    toUserId: string;
    companyId: string | null;
    contextSiteId?: string | null;
}) => {
    const commonId = buildChatCommonId(params.fromUserId, params.toUserId);
    const companyObjectId = params.companyId
        ? new Types.ObjectId(params.companyId)
        : null;
    const contextSiteId = params.contextSiteId
        ? new Types.ObjectId(params.contextSiteId)
        : null;

    const sides = [
        { from: params.fromUserId, to: params.toUserId },
        { from: params.toUserId, to: params.fromUserId },
    ];

    const results = [];
    for (const side of sides) {
        const row = await Inbox.findOneAndUpdate(
            {
                commonId,
                from: new Types.ObjectId(side.from),
            },
            {
                $set: {
                    to: new Types.ObjectId(side.to),
                    companyId: companyObjectId,
                    conversationType: "direct",
                    ...(contextSiteId ? { contextSiteId } : {}),
                    deletedAt: null,
                },
                $setOnInsert: {
                    commonId,
                    from: new Types.ObjectId(side.from),
                    unreadCount: 0,
                    cleanAt: null,
                    readAt: null,
                    isStopped: false,
                    stoppedAt: null,
                    stopReason: null,
                    conversationType: "direct",
                    ...(contextSiteId ? {} : { contextSiteId: null }),
                },
            },
            { upsert: true, new: true }
        ).lean();
        results.push(row);
    }

    return { commonId, rows: results };
};
