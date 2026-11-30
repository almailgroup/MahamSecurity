import type { Socket } from "socket.io-client";

export type InboxContact = {
    _id: string;
    name: string;
    email?: string;
    mobile?: string;
    profileImage?: string | null;
    userType: number;
    isAdmin?: boolean;
    /** Present for Company viewers on Site Supervisor / Employee peers. */
    siteManagementName?: string | null;
};

export type InboxGroupMeta = {
    _id: string;
    name: string;
    image?: string | null;
    description?: string | null;
    createdBy: string;
    companyId?: string | null;
    commonId: string;
    memberCount?: number;
    memberIds?: string[];
};

export type InboxThread = {
    _id?: string;
    commonId: string;
    from?: string;
    to?: string;
    conversationType?: "direct" | "group";
    unreadCount?: number;
    isStopped?: boolean;
    stopReason?: string | null;
    contextSiteId?: string | null;
    peer?: InboxContact | null;
    group?: InboxGroupMeta | null;
    isGroupAdmin?: boolean;
    lastMessage?: ChatMessage | null;
    updatedAt?: string;
};

export type ChatSystemEvent = {
    kind: "member_added" | "member_removed" | "member_left";
    actorId: string;
    actorName: string;
    targetIds?: string[];
    targetNames?: string[];
};

export type ChatMessageData = {
    msg: string;
    msgType: number;
    media: Array<{
        media: string;
        name: string;
        thumbnail?: string | null;
        caption?: string;
    }>;
    latitude?: number | null;
    longitude?: number | null;
    systemEvent?: ChatSystemEvent | null;
};

export type ChatReplyPreview = {
    _id?: string;
    from?: string;
    fromName?: string;
    messageData?: ChatMessageData | null;
};

export type ChatMessage = {
    _id: string;
    from: string;
    to: string;
    fromName?: string;
    fromProfileImage?: string | null;
    commonId: string;
    conversationType?: "direct" | "group";
    messageData: ChatMessageData;
    isDeleted?: boolean;
    editAt?: string | null;
    replyMsg?: ChatReplyPreview | null;
    replyMsgId?: string | null;
    createdAt?: string;
    canEdit?: boolean;
};

export const isGroupThread = (thread?: Pick<InboxThread, "conversationType" | "commonId" | "group"> | null) =>
    thread?.conversationType === "group" ||
    Boolean(thread?.group) ||
    Boolean(thread?.commonId?.startsWith("group_"));

export const emitChat = (socket: Socket | null | undefined, event: string, payload?: unknown) => {
    if (!socket?.connected) return;
    socket.emit(event, payload ?? {});
};

export const onChat = (
    socket: Socket | null | undefined,
    event: string,
    handler: (...args: any[]) => void
) => {
    if (!socket) return () => undefined;
    socket.on(event, handler);
    return () => {
        socket.off(event, handler);
    };
};
