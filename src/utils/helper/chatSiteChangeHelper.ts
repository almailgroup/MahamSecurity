import { Server } from "socket.io";
import { ChatStopReason } from "../enum";
import {
    resumeConversationsAfterUserReactivated,
    resumeSiteSupervisorReassignedConversations,
    stopAllConversationsForUser,
    stopGuardSiteScopedConversations,
    stopSiteSupervisorUnassignedConversations,
} from "./chatHelper";
import {
    emitChatConversationsResumed,
    emitChatConversationsStopped,
} from "../../socket/chatHandler";

/** Stop Guard↔SM/SS chats after site change and notify via sockets when io is available. */
export async function handleGuardSiteChangeForChat(params: {
    guardUserId: string;
    previousSiteId?: string | null;
    newSiteId?: string | null;
    io?: Server | null;
}) {
    const previous = params.previousSiteId ? String(params.previousSiteId) : null;
    const next = params.newSiteId ? String(params.newSiteId) : null;
    if (previous && next && previous === next) {
        return [];
    }

    const notifies = await stopGuardSiteScopedConversations({
        guardUserId: params.guardUserId,
        previousSiteId: previous,
        newSiteId: next,
    });

    if (notifies.length && params.io) {
        emitChatConversationsStopped(params.io, notifies);
    }

    return notifies;
}

/** Stop chats when Site Supervisor is removed from Site Management assignment(s). */
export async function handleSiteSupervisorUnassignedForChat(params: {
    siteSupervisorUserId: string;
    removedSiteManagementIds: string[];
    io?: Server | null;
}) {
    const removed = [...new Set(params.removedSiteManagementIds.map(String))].filter(Boolean);
    if (!removed.length) return [];

    const notifies = await stopSiteSupervisorUnassignedConversations({
        siteSupervisorUserId: params.siteSupervisorUserId,
        removedSiteManagementIds: removed,
    });

    if (notifies.length && params.io) {
        emitChatConversationsStopped(params.io, notifies);
    }

    return notifies;
}

/** Resume chats when Site Supervisor is reassigned to Site Management site(s). */
export async function handleSiteSupervisorReassignedForChat(params: {
    siteSupervisorUserId: string;
    addedSiteManagementIds: string[];
    io?: Server | null;
}) {
    const added = [...new Set(params.addedSiteManagementIds.map(String))].filter(Boolean);
    if (!added.length) return [];

    const notifies = await resumeSiteSupervisorReassignedConversations({
        siteSupervisorUserId: params.siteSupervisorUserId,
        addedSiteManagementIds: added,
    });

    if (notifies.length && params.io) {
        emitChatConversationsResumed(params.io, notifies);
    }

    return notifies;
}

/** Stop all open chats when a user is deactivated or deleted. */
export async function handleUserLifecycleStopForChat(params: {
    userId: string;
    stopReason: ChatStopReason.USER_DEACTIVATED | ChatStopReason.USER_DELETED;
    io?: Server | null;
}) {
    const notifies = await stopAllConversationsForUser({
        userId: params.userId,
        stopReason: params.stopReason,
    });

    if (notifies.length && params.io) {
        emitChatConversationsStopped(params.io, notifies);
    }

    return notifies;
}

/** Resume chats after a deactivated user is activated again. */
export async function handleUserReactivatedForChat(params: {
    userId: string;
    io?: Server | null;
}) {
    const notifies = await resumeConversationsAfterUserReactivated({
        userId: params.userId,
    });

    if (notifies.length && params.io) {
        emitChatConversationsResumed(params.io, notifies);
    }

    return notifies;
}
