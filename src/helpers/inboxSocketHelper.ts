import type { Socket } from "socket.io-client";

export type InboxContact = {
    _id: string;
    name: string;
    email?: string;
    mobile?: string;
    profileImage?: string | null;
    userType: number;
};

export type InboxThread = {
    _id?: string;
    commonId: string;
    from?: string;
    to?: string;
    unreadCount?: number;
    isStopped?: boolean;
    stopReason?: string | null;
    contextSiteId?: string | null;
    peer?: InboxContact | null;
    lastMessage?: ChatMessage | null;
    updatedAt?: string;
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
};

export type ChatReplyPreview = {
    _id?: string;
    from?: string;
    messageData?: ChatMessageData | null;
};

export type ChatMessage = {
    _id: string;
    from: string;
    to: string;
    commonId: string;
    messageData: ChatMessageData;
    isDeleted?: boolean;
    editAt?: string | null;
    replyMsg?: ChatReplyPreview | null;
    replyMsgId?: string | null;
    createdAt?: string;
    canEdit?: boolean;
};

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
