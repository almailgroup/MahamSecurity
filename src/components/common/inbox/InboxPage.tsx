"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { SocketContext } from "@/context/SocketProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
    ChatMessage,
    InboxContact,
    InboxThread,
    emitChat,
    onChat,
} from "@/helpers/inboxSocketHelper";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { cn } from "@/lib/utils";
import {
    MessageSquare,
    Send,
    Search,
    Pencil,
    Trash2,
    Reply,
    X,
    Plus,
    MapPin,
    Loader,
    FileAudio,
    ArrowLeft,
} from "lucide-react";
import { toast } from "react-toastify";
import ChatLocationMapModal, { ChatLocationPreview } from "@/modals/ChatLocationMapModal";
import Swal from "sweetalert2";
import { UserType } from "@/actions/clientCommon";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import moment from "moment-timezone";

type Props = {
    t: (key: string, options?: Record<string, unknown>) => string;
};

const CHAT_MESSAGE_MAX_LENGTH = 2000;
const MAX_CHAT_FILES = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE = 30 * 1024 * 1024;
const MAX_AUDIO_SIZE = 15 * 1024 * 1024;
const IMAGE_BASE = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const MSG_TYPE = { TEXT: 1, IMAGE: 2, VIDEO: 3, AUDIO: 4, MULTIPLE: 5, LOCATION: 6 } as const;

type PendingMedia = {
    localUrl: string;
    kind: "image" | "video" | "audio";
    file: File;
    uploadedPath?: string;
    name: string;
};

const mediaUrl = (path?: string | null) => {
    if (!path) return "";
    if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("blob:")) {
        return path;
    }
    return `${IMAGE_BASE.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
};

const getInitials = (name?: string | null) => {
    const parts = String(name || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const ChatPeerAvatar = ({
    name,
    profileImage,
    className,
}: {
    name?: string | null;
    profileImage?: string | null;
    className?: string;
}) => {
    const src = mediaUrl(profileImage);
    return (
        <Avatar
            className={cn(
                "h-9 w-9 shrink-0 border border-border bg-muted ring-1 ring-foreground/20",
                className
            )}
        >
            {src ? <AvatarImage src={src} alt={name || ""} /> : null}
            <AvatarFallback className="bg-muted text-xs font-semibold text-foreground">
                {getInitials(name)}
            </AvatarFallback>
        </Avatar>
    );
};

const detectKind = (file: File): PendingMedia["kind"] | null => {
    if (file.type.startsWith("image/")) return "image";
    if (file.type.startsWith("video/")) return "video";
    if (file.type.startsWith("audio/")) return "audio";
    return null;
};

const msgTypeFromKind = (kind: PendingMedia["kind"]) => {
    if (kind === "video") return MSG_TYPE.VIDEO;
    if (kind === "audio") return MSG_TYPE.AUDIO;
    return MSG_TYPE.IMAGE;
};

const isVideoPath = (nameOrPath?: string | null, msgType?: number) =>
    // MULTIPLE: classify each file by extension only
    (msgType === MSG_TYPE.VIDEO) ||
    /\.(mp4|webm|mov|mkv)(\?|$)/i.test(nameOrPath || "");

const isAudioPath = (nameOrPath?: string | null, msgType?: number) =>
    (msgType === MSG_TYPE.AUDIO) ||
    /\.(mp3|wav|ogg|m4a|aac)(\?|$)/i.test(nameOrPath || "");

const isImagePath = (nameOrPath?: string | null, msgType?: number) =>
    (msgType === MSG_TYPE.IMAGE) ||
    (!isVideoPath(nameOrPath, msgType) &&
        !isAudioPath(nameOrPath, msgType) &&
        /\.(jpe?g|png|gif|webp|bmp)(\?|$)/i.test(nameOrPath || ""));

const getChatRoleLabel = (
    userType: number | undefined,
    t: (key: string, options?: Record<string, unknown>) => string
) => {
    switch (userType) {
        case UserType.ADMIN:
            return t("roles.admin") || "Admin";
        case UserType.SUB_ADMIN:
            return t("roles.sub_admin") || "Sub Admin";
        case UserType.COMPANY:
            return t("roles.company") || "Company";
        case UserType.COMPANY_ROLE:
            return t("roles.supervisor") || "Member";
        case UserType.GUARD:
            return t("roles.guard") || "Employee";
        case UserType.SITE_MANAGEMENT:
            return t("roles.site_management") || "Site Management";
        case UserType.SITE_SUPERVISOR:
            return t("roles.site_supervisor") || "Site Supervisor";
        default:
            return "";
    }
};

const CHAT_ROLE_GROUP_ORDER = [
    UserType.ADMIN,
    UserType.SUB_ADMIN,
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
    UserType.GUARD,
];

const groupByChatRole = <T,>(
    items: T[],
    getUserType: (item: T) => number | undefined,
    t: (key: string, options?: Record<string, unknown>) => string
) => {
    const buckets = new Map<number, T[]>();
    const other: T[] = [];
    for (const item of items) {
        const userType = Number(getUserType(item));
        if (!CHAT_ROLE_GROUP_ORDER.includes(userType)) {
            other.push(item);
            continue;
        }
        const rows = buckets.get(userType) || [];
        rows.push(item);
        buckets.set(userType, rows);
    }
    const groups = CHAT_ROLE_GROUP_ORDER.filter((userType) => buckets.has(userType)).map(
        (userType) => ({
            key: String(userType),
            label: getChatRoleLabel(userType, t),
            items: buckets.get(userType) || [],
        })
    );
    if (other.length) {
        groups.push({
            key: "other",
            label: t("inbox.unknown") || "Unknown",
            items: other,
        });
    }
    return groups;
};

const formatChatDisplayName = (
    name: string | undefined,
    _userType: number | undefined,
    t: (key: string, options?: Record<string, unknown>) => string
) => name || t("inbox.unknown") || "Unknown";

const STOP_REASON = {
    GUARD_SITE_CHANGED: "GUARD_SITE_CHANGED",
    SITE_SUPERVISOR_UNASSIGNED: "SITE_SUPERVISOR_UNASSIGNED",
    USER_DEACTIVATED: "USER_DEACTIVATED",
    USER_DELETED: "USER_DELETED",
} as const;

/** Role-aware stopped-conversation copy for all chat participants. */
const getStoppedConversationMessage = (
    stopReason: string | null | undefined,
    myUserType: number | undefined,
    peerUserType: number | undefined,
    t: (key: string, options?: Record<string, unknown>) => string
) => {
    const reason = stopReason || STOP_REASON.GUARD_SITE_CHANGED;

    if (reason === STOP_REASON.SITE_SUPERVISOR_UNASSIGNED) {
        if (
            myUserType === UserType.SITE_SUPERVISOR &&
            peerUserType === UserType.SITE_SUPERVISOR
        ) {
            return (
                t("inbox.stop_supervisor_shared_site") ||
                "You no longer share an assigned site with this supervisor."
            );
        }
        if (myUserType === UserType.SITE_SUPERVISOR) {
            return (
                t("inbox.stop_supervisor_unassigned_self") ||
                "You are no longer part of this site."
            );
        }
        if (
            peerUserType === UserType.SITE_SUPERVISOR ||
            myUserType === UserType.SITE_MANAGEMENT ||
            myUserType === UserType.GUARD
        ) {
            return (
                t("inbox.stop_supervisor_unassigned") ||
                "This supervisor is no longer part of this site."
            );
        }
        return (
            t("inbox.stop_supervisor_unassigned") ||
            "This supervisor is no longer part of this site."
        );
    }

    if (reason === STOP_REASON.USER_DEACTIVATED) {
        return (
            t("inbox.stop_user_deactivated") ||
            "This user has been deactivated. Messaging is no longer available."
        );
    }

    if (reason === STOP_REASON.USER_DELETED) {
        return (
            t("inbox.stop_user_deleted") ||
            "This user has been deleted. Messaging is no longer available."
        );
    }

    // GUARD_SITE_CHANGED and unknown
    if (myUserType === UserType.GUARD) {
        return (
            t("inbox.stop_guard_site_changed_self") ||
            "You are no longer assigned to this site. Messaging is no longer available."
        );
    }
    return (
        t("inbox.stop_guard_site_changed") ||
        t("inbox.conversation_stopped") ||
        "Conversation stopped because the employee site changed."
    );
};

export default function InboxPage({ t }: Props) {
    const { chatClient, connected } = useContext(SocketContext);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const myId = String(adminData?._id || adminData?.id || "");
    const myUserType = Number(adminData?.userType);
    const companyTimezone =
        adminData?.attendanceTimezone || moment.tz.guess() || "UTC";

    const [threads, setThreads] = useState<InboxThread[]>([]);
    const [contacts, setContacts] = useState<InboxContact[]>([]);
    const [contactSearch, setContactSearch] = useState("");
    const [inboxSearch, setInboxSearch] = useState("");
    const [showContacts, setShowContacts] = useState(false);
    const [draftPeer, setDraftPeer] = useState<InboxContact | null>(null);
    const [activeCommonId, setActiveCommonId] = useState<string | null>(null);
    const [activePeer, setActivePeer] = useState<InboxContact | null>(null);
    const [isStopped, setIsStopped] = useState(false);
    const [stopReason, setStopReason] = useState<string | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [draft, setDraft] = useState("");
    const [editWindowMinutes, setEditWindowMinutes] = useState(15);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
    const [pendingMedia, setPendingMedia] = useState<PendingMedia[]>([]);
    const [uploading, setUploading] = useState(false);
    const [sharingLocation, setSharingLocation] = useState(false);
    const [locationMapOpen, setLocationMapOpen] = useState(false);
    const [locationPoint, setLocationPoint] = useState<{ lat: number; lng: number } | null>(null);
    const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const messagesScrollRef = useRef<HTMLDivElement | null>(null);
    const messagesEndRef = useRef<HTMLDivElement | null>(null);
    const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const activeCommonIdRef = useRef<string | null>(null);
    const activePeerRef = useRef<InboxContact | null>(null);
    const draftPeerRef = useRef<InboxContact | null>(null);
    const messagesRef = useRef<ChatMessage[]>([]);
    const forceScrollBottomRef = useRef(false);
    const contactSearchRef = useRef("");
    const inboxSearchRef = useRef("");
    const showContactsRef = useRef(false);

    activeCommonIdRef.current = activeCommonId;
    activePeerRef.current = activePeer;
    draftPeerRef.current = draftPeer;
    messagesRef.current = messages;
    contactSearchRef.current = contactSearch;
    showContactsRef.current = showContacts;

    const scrollMessagesToBottom = useCallback((smooth = true) => {
        const run = () => {
            const container = messagesScrollRef.current;
            if (!container) return;
            if (smooth && typeof container.scrollTo === "function") {
                container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
            } else {
                container.scrollTop = container.scrollHeight;
            }
            messagesEndRef.current?.scrollIntoView({
                behavior: smooth ? "smooth" : "auto",
                block: "end",
            });
        };
        // Wait for layout after message list paints
        requestAnimationFrame(() => {
            run();
            requestAnimationFrame(run);
        });
    }, []);

    const loadInbox = useCallback(
        (search?: string) => {
            const term = (search !== undefined ? search : inboxSearchRef.current).trim();
            inboxSearchRef.current = term;
            emitChat(chatClient, "chatGetInbox", {
                search: term || undefined,
                page: 1,
                limit: 50,
            });
        },
        [chatClient]
    );

    const clearPendingMedia = useCallback(() => {
        setPendingMedia((prev) => {
            prev.forEach((p) => URL.revokeObjectURL(p.localUrl));
            return [];
        });
    }, []);

    const scrollToMessage = useCallback(
        (messageId?: string | null) => {
            if (!messageId) return;
            const id = String(messageId);
            const exists = messagesRef.current.some((m) => m._id === id && !m.isDeleted);
            if (!exists) {
                toast.info(t("inbox.original_unavailable") || "Original message is unavailable.");
                return;
            }
            const el = messageRefs.current[id];
            if (!el) return;
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            setHighlightedMsgId(id);
            if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
            highlightTimerRef.current = setTimeout(() => setHighlightedMsgId(null), 1600);
        },
        [t]
    );

    useEffect(() => {
        return () => {
            if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
        };
    }, []);

    // Auto-scroll when messages load or a new message is appended (send / receive)
    const lastMessageId = messages.length ? messages[messages.length - 1]?._id : null;
    useEffect(() => {
        if (!activeCommonId || !lastMessageId) return;
        const instant = forceScrollBottomRef.current;
        forceScrollBottomRef.current = false;
        scrollMessagesToBottom(!instant);
    }, [activeCommonId, lastMessageId, scrollMessagesToBottom]);

    const loadContacts = useCallback(
        (search?: string) => {
            const term = search?.trim() || "";
            contactSearchRef.current = term;
            emitChat(chatClient, "chatGetContacts", {
                search: term || undefined,
                page: 1,
                limit: 50,
            });
        },
        [chatClient]
    );

    // Register listeners first, then fetch inbox — avoid missing chatInbox if emit races ahead of .on()
    useEffect(() => {
        if (!chatClient || !connected) return;

        const offs = [
            onChat(chatClient, "chatInbox", (payload: { data?: InboxThread[]; search?: string }) => {
                const incoming = (payload?.search ?? "").trim();
                if (incoming !== inboxSearchRef.current.trim()) return;
                const activeId = activeCommonIdRef.current;
                const rows = payload?.data || [];
                // Active open chat is treated as read in the UI
                setThreads(
                    activeId
                        ? rows.map((row) =>
                              row.commonId === activeId ? { ...row, unreadCount: 0 } : row
                          )
                        : rows
                );
                // Keep open-chat stop banner in sync (e.g. peer reactivated)
                if (activeId) {
                    const activeRow = rows.find((r) => r.commonId === activeId);
                    if (activeRow) {
                        setIsStopped(Boolean(activeRow.isStopped));
                        setStopReason(activeRow.stopReason || null);
                        if ((activeRow.unreadCount || 0) > 0) {
                            emitChat(chatClient, "chatRead", { commonId: activeId });
                        }
                    }
                }
            }),
            onChat(chatClient, "chatContacts", (payload: { data?: InboxContact[]; search?: string }) => {
                const incoming = (payload?.search ?? "").trim();
                if (incoming !== contactSearchRef.current.trim()) return;
                setContacts(payload?.data || []);
            }),
            onChat(
                chatClient,
                "chatMessages",
                (payload: {
                    data?: ChatMessage[];
                    meta?: { editWindowMinutes?: number };
                    conversation?: {
                        commonId?: string;
                        isStopped?: boolean;
                        stopReason?: string | null;
                    };
                }) => {
                    setMessages((payload?.data || []).filter((m) => !m.isDeleted));
                    if (payload?.meta?.editWindowMinutes) {
                        setEditWindowMinutes(payload.meta.editWindowMinutes);
                    }
                    const stopped = Boolean(payload?.conversation?.isStopped);
                    const reason = payload?.conversation?.stopReason || null;
                    setIsStopped(stopped);
                    setStopReason(reason);
                    if (stopped && payload?.conversation?.commonId) {
                        setThreads((prev) =>
                            prev.map((row) =>
                                row.commonId === payload.conversation?.commonId
                                    ? { ...row, isStopped: true, stopReason: reason }
                                    : row
                            )
                        );
                    }
                }
            ),
            onChat(chatClient, "chatMessage", (message: ChatMessage) => {
                if (!message?.commonId || message.isDeleted) return;
                const peer = draftPeerRef.current;
                const peerId = peer?._id;
                const openedFromDraft =
                    Boolean(peer) &&
                    Boolean(peerId) &&
                    (String(message.from) === peerId || String(message.to) === peerId) &&
                    (String(message.from) === myId || String(message.to) === myId);
                if (openedFromDraft && peer) {
                    activeCommonIdRef.current = message.commonId;
                    activePeerRef.current = peer;
                    draftPeerRef.current = null;
                    setActiveCommonId(message.commonId);
                    setActivePeer(peer);
                    setDraftPeer(null);
                    setShowContacts(false);
                    setMessages([message]);
                    setIsStopped(false);
                    setStopReason(null);
                    emitChat(chatClient, "joinChat", { commonId: message.commonId });
                    setContacts((prev) => prev.filter((c) => c._id !== peerId));
                }
                const isActive =
                    !openedFromDraft && activeCommonIdRef.current === message.commonId;
                setMessages((prev) => {
                    if (!isActive) return prev;
                    if (prev.some((m) => m._id === message._id)) {
                        return prev.map((m) => (m._id === message._id ? message : m));
                    }
                    return [...prev, message];
                });
                if (isActive) {
                    // Viewing this thread — clear unread immediately and on server
                    setThreads((prev) =>
                        prev.map((row) =>
                            row.commonId === message.commonId
                                ? { ...row, unreadCount: 0 }
                                : row
                        )
                    );
                    if (String(message.from) !== myId) {
                        emitChat(chatClient, "chatRead", { commonId: message.commonId });
                    }
                }
                loadInbox();
            }),
            onChat(chatClient, "chatMessageEdited", (message: ChatMessage) => {
                if (message.isDeleted) {
                    setMessages((prev) => prev.filter((m) => m._id !== message._id));
                    return;
                }
                setMessages((prev) =>
                    prev.map((m) => (m._id === message._id ? { ...m, ...message } : m))
                );
            }),
            onChat(chatClient, "chatMessageDeleted", (message: ChatMessage) => {
                setMessages((prev) => prev.filter((m) => m._id !== message._id));
                setEditingId((id) => (id === message._id ? null : id));
                setReplyTo((prev) => (prev?._id === message._id ? null : prev));
            }),
            onChat(
                chatClient,
                "chatInboxUpdated",
                (payload?: { commonId?: string; inbox?: { unreadCount?: number } }) => {
                    const activeId = activeCommonIdRef.current;
                    if (activeId && payload?.commonId === activeId) {
                        setThreads((prev) =>
                            prev.map((row) =>
                                row.commonId === activeId ? { ...row, unreadCount: 0 } : row
                            )
                        );
                        emitChat(chatClient, "chatRead", { commonId: activeId });
                    }
                    loadInbox();
                    // Keep New chat list in sync when a conversation is created/updated
                    if (showContactsRef.current) {
                        loadContacts(contactSearchRef.current);
                    }
                }
            ),
            onChat(
                chatClient,
                "chatConversationStopped",
                (payload: { commonId?: string; stopReason?: string }) => {
                    loadInbox();
                    if (payload?.commonId && payload.commonId === activeCommonIdRef.current) {
                        setIsStopped(true);
                        setStopReason(payload.stopReason || "GUARD_SITE_CHANGED");
                    }
                }
            ),
            onChat(
                chatClient,
                "chatConversationResumed",
                (payload: { commonId?: string }) => {
                    loadInbox();
                    if (payload?.commonId && payload.commonId === activeCommonIdRef.current) {
                        setIsStopped(false);
                        setStopReason(null);
                    }
                    setThreads((prev) =>
                        prev.map((row) =>
                            row.commonId === payload?.commonId
                                ? { ...row, isStopped: false, stopReason: null }
                                : row
                        )
                    );
                }
            ),
            onChat(chatClient, "chatReadDone", () => {
                loadInbox();
            }),
            onChat(
                chatClient,
                "chatError",
                (payload: { event?: string; error?: string; message?: string }) => {
                    const key = payload?.error || "inbox.error";
                    const translated = t(key);
                    toast.error(
                        translated !== key
                            ? translated
                            : payload?.message || t("inbox.error") || "Chat error"
                    );
                }
            ),
        ];

        loadInbox();

        return () => {
            offs.forEach((off) => off());
        };
    }, [chatClient, connected, loadInbox, loadContacts, myId, t]);

    useEffect(() => {
        return () => {
            if (activeCommonId && chatClient) {
                emitChat(chatClient, "leaveChat", { commonId: activeCommonId });
            }
        };
    }, [activeCommonId, chatClient]);

    const closeActiveChat = useCallback(() => {
        if (activeCommonId) {
            emitChat(chatClient, "leaveChat", { commonId: activeCommonId });
        }
        setActiveCommonId(null);
        setActivePeer(null);
        setIsStopped(false);
        setStopReason(null);
        setMessages([]);
        setEditingId(null);
        setReplyTo(null);
        setDraft("");
        clearPendingMedia();
    }, [activeCommonId, chatClient, clearPendingMedia]);

    const openThread = (thread: InboxThread) => {
        if (activeCommonId && activeCommonId !== thread.commonId) {
            emitChat(chatClient, "leaveChat", { commonId: activeCommonId });
        }
        setActiveCommonId(thread.commonId);
        setActivePeer(thread.peer || null);
        setIsStopped(Boolean(thread.isStopped));
        setStopReason(thread.stopReason || null);
        setMessages([]);
        setEditingId(null);
        setReplyTo(null);
        setDraft("");
        clearPendingMedia();
        forceScrollBottomRef.current = true;
        // Optimistic: hide unread badge as soon as the chat is opened
        setThreads((prev) =>
            prev.map((row) =>
                row.commonId === thread.commonId ? { ...row, unreadCount: 0 } : row
            )
        );
        emitChat(chatClient, "joinChat", { commonId: thread.commonId });
        emitChat(chatClient, "chatGetMessages", {
            commonId: thread.commonId,
            page: 1,
            limit: 50,
        });
        emitChat(chatClient, "chatRead", { commonId: thread.commonId });
    };

    const startWithContact = (contact: InboxContact) => {
        if (activeCommonId) {
            emitChat(chatClient, "leaveChat", { commonId: activeCommonId });
        }
        setActiveCommonId(null);
        setActivePeer(null);
        setMessages([]);
        setEditingId(null);
        setReplyTo(null);
        setDraft("");
        setIsStopped(false);
        setStopReason(null);
        clearPendingMedia();
        setDraftPeer(contact);
    };

    const handlePickFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        event.target.value = "";
        if (!files.length || isStopped || editingId) return;

        if (pendingMedia.length + files.length > MAX_CHAT_FILES) {
            toast.error(t("inbox.max_files") || `You can upload up to ${MAX_CHAT_FILES} files.`);
            return;
        }

        for (const file of files) {
            const kind = detectKind(file);
            if (!kind) {
                toast.error(t("inbox.invalid_media_type") || "Only image, video, or audio files are allowed.");
                return;
            }
            const max =
                kind === "image" ? MAX_IMAGE_SIZE : kind === "video" ? MAX_VIDEO_SIZE : MAX_AUDIO_SIZE;
            if (file.size > max) {
                toast.error(
                    t("inbox.file_too_large") ||
                        `File is too large (max ${Math.round(max / (1024 * 1024))}MB).`
                );
                return;
            }
        }

        let staged: PendingMedia[] = [];
        try {
            setUploading(true);
            staged = files.map((file) => {
                const kind = detectKind(file)!;
                return {
                    localUrl: URL.createObjectURL(file),
                    kind,
                    file,
                    name: file.name,
                };
            });

            const uploaded = await uploadS3File(
                staged.map((s) => s.file),
                "chat"
            );
            const paths = (Array.isArray(uploaded) ? uploaded : [uploaded])
                .map((item: { path?: string } | string) =>
                    typeof item === "string" ? item : item?.path
                )
                .filter(Boolean) as string[];

            if (paths.length !== staged.length) {
                throw new Error(t("common.failed_to_upload") || "Failed to upload files.");
            }

            setPendingMedia((prev) => [
                ...prev,
                ...staged.map((item, i) => ({ ...item, uploadedPath: paths[i] })),
            ]);
        } catch (error: any) {
            staged.forEach((s) => URL.revokeObjectURL(s.localUrl));
            toast.error(error?.message || t("common.failed_to_upload") || "Failed to upload files.");
        } finally {
            setUploading(false);
        }
    };

    const removePendingMedia = (index: number) => {
        setPendingMedia((prev) => {
            const next = [...prev];
            const [removed] = next.splice(index, 1);
            if (removed) URL.revokeObjectURL(removed.localUrl);
            return next;
        });
    };

    const sendOrEdit = () => {
        const text = draft.trim();
        const peer = activePeer || draftPeer;
        if (!peer || isStopped || uploading) return;

        if (editingId) {
            if (!text) return;
            if (text.length > CHAT_MESSAGE_MAX_LENGTH) {
                toast.error(t("inbox.msg_too_long") || "Message cannot exceed 2000 characters.");
                return;
            }
            emitChat(chatClient, "chatEdit", { messageId: editingId, msg: text });
            setEditingId(null);
            setReplyTo(null);
            setDraft("");
            return;
        }

        if (!text && pendingMedia.length === 0) return;
        if (text.length > CHAT_MESSAGE_MAX_LENGTH) {
            toast.error(t("inbox.msg_too_long") || "Message cannot exceed 2000 characters.");
            return;
        }
        if (pendingMedia.some((m) => !m.uploadedPath)) {
            toast.error(t("common.failed_to_upload") || "Failed to upload files.");
            return;
        }

        const media = pendingMedia.map((m) => ({
            media: m.uploadedPath!,
            name: m.name,
            thumbnail: null as string | null,
            caption: "",
        }));
        const msgType =
            media.length > 1
                ? MSG_TYPE.MULTIPLE
                : media.length === 1
                  ? msgTypeFromKind(pendingMedia[0].kind)
                  : MSG_TYPE.TEXT;

        forceScrollBottomRef.current = true;
        emitChat(chatClient, replyTo ? "chatReply" : "chatSend", {
            to: peer._id,
            commonId: activeCommonId || undefined,
            messageData: { msg: text, msgType, media },
            ...(replyTo ? { replyMsgId: replyTo._id } : {}),
        });
        setReplyTo(null);
        setDraft("");
        clearPendingMedia();
    };

    const closeLocationMap = () => {
        setLocationMapOpen(false);
        setLocationPoint(null);
        setSharingLocation(false);
    };

    const shareLocation = () => {
        const peer = activePeer || draftPeer;
        if (!peer || isStopped || uploading || sharingLocation || editingId) return;
        if (!navigator.geolocation) {
            toast.error(t("inbox.location_unavailable") || "Location is not available on this device.");
            return;
        }
        setLocationPoint(null);
        setLocationMapOpen(true);
        setSharingLocation(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setSharingLocation(false);
                setLocationPoint({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                });
            },
            () => {
                setSharingLocation(false);
                setLocationMapOpen(false);
                toast.error(
                    t("inbox.location_unavailable") || "Location is not available on this device."
                );
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        );
    };

    const submitSharedLocation = () => {
        const peer = activePeer || draftPeer;
        if (!peer || !locationPoint) return;
        forceScrollBottomRef.current = true;
        emitChat(chatClient, "chatSend", {
            to: peer._id,
            commonId: activeCommonId || undefined,
            messageData: {
                msg: "",
                msgType: MSG_TYPE.LOCATION,
                media: [],
                latitude: locationPoint.lat,
                longitude: locationPoint.lng,
            },
        });
        closeLocationMap();
    };

    const canEditMessage = (message: ChatMessage) => {
        if (isStopped || message.isDeleted || String(message.from) !== myId) return false;
        if (message.canEdit === false) return false;
        // Only text messages (msgType 1) are editable
        if (Number(message.messageData?.msgType) !== MSG_TYPE.TEXT) return false;
        if (!message.createdAt) return false;
        const elapsed = Date.now() - new Date(message.createdAt).getTime();
        return elapsed <= editWindowMinutes * 60 * 1000;
    };

    const connectionLabel = useMemo(() => {
        if (!connected) return t("inbox.connecting") || "Connecting…";
        return null;
    }, [connected, t]);

    const contactGroups = useMemo(
        () => groupByChatRole(contacts, (contact) => contact.userType, t),
        [contacts, t]
    );
    const threadGroups = useMemo(
        () => groupByChatRole(threads, (thread) => thread.peer?.userType, t),
        [threads, t]
    );

    // Mobile: list OR chat (not both). Desktop: side-by-side.
    const panelPeer = activePeer || draftPeer;
    const mobileShowChat = Boolean(panelPeer);

    return (
        <div className="flex h-[calc(100dvh-9rem)] min-h-[360px] overflow-hidden rounded-lg border border-border bg-card sm:h-[calc(100vh-10rem)] sm:min-h-[480px]">
            <aside
                className={cn(
                    "flex w-full flex-col border-border md:max-w-xs md:border-r md:w-80",
                    mobileShowChat ? "hidden md:flex" : "flex"
                )}
            >
                <div className="flex items-center justify-between gap-2 border-b border-border p-3">
                    <div className="min-w-0 truncate font-medium">
                        {showContacts
                            ? t("inbox.new_chat") || "New chat"
                            : t("inbox.conversations") || "Conversations"}
                    </div>
                    <Button
                        size="sm"
                        variant="outline"
                        className="shrink-0"
                        onClick={() => {
                            closeActiveChat();
                            if (showContacts) {
                                setShowContacts(false);
                                setContactSearch("");
                                setDraftPeer(null);
                                return;
                            }
                            setShowContacts(true);
                            loadContacts(contactSearch);
                        }}
                    >
                        {showContacts
                            ? t("common.back") || "Back"
                            : t("inbox.new_chat") || "New chat"}
                    </Button>
                </div>

                {showContacts ? (
                    <div className="flex flex-1 flex-col overflow-hidden p-2">
                        <div className="relative mb-2">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-8"
                                placeholder={t("inbox.search_contacts") || "Search contacts"}
                                value={contactSearch}
                                onChange={(e) => {
                                    setContactSearch(e.target.value);
                                    loadContacts(e.target.value);
                                }}
                            />
                        </div>
                        <div className="flex-1 space-y-2 overflow-y-auto">
                            {contactGroups.map((group) => (
                                <div key={group.key} className="space-y-1">
                                    <p className="px-3 pt-1 text-xs font-semibold text-foreground/50">
                                        {group.label}
                                    </p>
                                    {group.items.map((c) => (
                                <button
                                    key={c._id}
                                    type="button"
                                    className={cn(
                                        "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-foreground/10 focus-visible:bg-foreground/10",
                                        draftPeer?._id === c._id && "bg-foreground/10"
                                    )}
                                    onClick={() => startWithContact(c)}
                                >
                                    <ChatPeerAvatar name={c.name} profileImage={c.profileImage} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-medium">
                                            {formatChatDisplayName(c.name, c.userType, t)}
                                        </span>
                                        <span className="block truncate text-xs text-foreground/60">
                                            {c.email || c.mobile || ""}
                                        </span>
                                    </span>
                                </button>
                                    ))}
                                </div>
                            ))}
                            {!contacts.length && (
                                <p className="p-3 text-sm text-foreground/60">
                                    {t("inbox.no_contacts") || "No contacts"}
                                </p>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-1 flex-col overflow-hidden p-2">
                        <div className="relative mb-2">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-8"
                                placeholder={t("inbox.search_conversations") || "Search conversations"}
                                value={inboxSearch}
                                onChange={(e) => {
                                    setInboxSearch(e.target.value);
                                    loadInbox(e.target.value);
                                }}
                            />
                        </div>
                        <div className="flex-1 space-y-2 overflow-y-auto">
                        {threadGroups.map((group) => (
                            <div key={group.key} className="space-y-1">
                                <p className="px-3 pt-1 text-xs font-semibold text-foreground/50">
                                    {group.label}
                                </p>
                        {group.items.map((thread) => (
                            <button
                                key={thread.commonId}
                                type="button"
                                className={cn(
                                    "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-foreground/10",
                                    activeCommonId === thread.commonId && "bg-foreground/10"
                                )}
                                onClick={() => openThread(thread)}
                            >
                                <ChatPeerAvatar
                                    name={thread.peer?.name}
                                    profileImage={thread.peer?.profileImage}
                                />
                                <span className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="truncate text-sm font-medium">
                                            {formatChatDisplayName(
                                                thread.peer?.name,
                                                thread.peer?.userType,
                                                t
                                            )}
                                        </span>
                                        {(thread.unreadCount || 0) > 0 &&
                                            thread.commonId !== activeCommonId && (
                                            <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">
                                                {thread.unreadCount}
                                            </span>
                                        )}
                                    </div>
                                    <span className="block truncate text-xs text-foreground/60">
                                        {thread.isStopped
                                            ? getStoppedConversationMessage(
                                                  thread.stopReason,
                                                  myUserType,
                                                  thread.peer?.userType,
                                                  t
                                              )
                                            : Number(thread.lastMessage?.messageData?.msgType) ===
                                                MSG_TYPE.LOCATION
                                              ? t("inbox.location") || "Location"
                                              : thread.lastMessage?.messageData?.msg ||
                                              (thread.lastMessage?.messageData?.media?.length
                                                  ? t("inbox.media") || "Media"
                                                  : thread.peer?.email ||
                                                    thread.peer?.mobile ||
                                                    "")}
                                    </span>
                                </span>
                            </button>
                        ))}
                            </div>
                        ))}
                        {!threads.length && (
                            <p className="p-3 text-sm text-foreground/60">
                                {inboxSearch.trim()
                                    ? t("inbox.no_conversation_results") || "No conversations found"
                                    : t("inbox.no_conversations") || "No conversations yet"}
                            </p>
                        )}
                        </div>
                    </div>
                )}
            </aside>

            <section
                className={cn(
                    "min-w-0 flex-1 flex-col",
                    mobileShowChat ? "flex" : "hidden md:flex"
                )}
            >
                {!panelPeer ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center text-foreground/60">
                        <MessageSquare className="h-10 w-10 opacity-40" />
                        <p>{connectionLabel || t("inbox.select_conversation") || "Select a conversation"}</p>
                    </div>
                ) : (
                    <>
                        <div className="flex items-start gap-2 border-b border-border px-3 py-3 sm:px-4">
                            <Button
                                type="button"
                                size="icon-md"
                                variant="ghost"
                                className="mt-0.5 shrink-0 md:hidden"
                                onClick={() => {
                                    if (!activeCommonId && draftPeer) {
                                        setDraftPeer(null);
                                        setDraft("");
                                        clearPendingMedia();
                                        return;
                                    }
                                    closeActiveChat();
                                    setShowContacts(false);
                                }}
                                aria-label={t("common.back") || "Back"}
                            >
                                <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
                            </Button>
                            <ChatPeerAvatar
                                name={panelPeer.name}
                                profileImage={panelPeer.profileImage}
                                className="mt-0.5 h-10 w-10"
                            />
                            <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-medium sm:text-base">
                                    {formatChatDisplayName(panelPeer.name, panelPeer.userType, t)}
                                </div>
                                {(panelPeer.email || panelPeer.mobile) && (
                                    <p className="truncate text-xs text-foreground/60">
                                        {panelPeer.email || panelPeer.mobile}
                                    </p>
                                )}
                            </div>
                            <div className="flex shrink-0 flex-wrap justify-end gap-1.5 sm:gap-2">
                                {messages.length > 0 && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="border-border bg-transparent px-2 text-foreground hover:bg-foreground/10 hover:text-foreground sm:px-3"
                                    onClick={async () => {
                                        if (!activeCommonId) return;
                                        const confirmed = await Swal.fire({
                                            title: t("inbox.clear_confirm_title") || "Clear chat?",
                                            text:
                                                t("inbox.clear_confirm_text") ||
                                                "Are you sure you want to clear this conversation history?",
                                            icon: "warning",
                                            showCancelButton: true,
                                            confirmButtonText: t("common.yes") || "Yes",
                                            cancelButtonText: t("common.cancel") || "Cancel",
                                            confirmButtonColor: "hsl(var(--primary))",
                                            cancelButtonColor: "hsl(var(--muted))",
                                        });
                                        if (!confirmed.isConfirmed) return;
                                        emitChat(chatClient, "chatClear", {
                                            commonId: activeCommonId,
                                        });
                                        setMessages([]);
                                    }}
                                >
                                    {t("inbox.clear") || "Clear"}
                                </Button>
                                )}
                                {activeCommonId && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="border-border bg-transparent px-2 text-destructive hover:bg-destructive/10 hover:text-destructive sm:px-3"
                                    onClick={async () => {
                                        if (!activeCommonId) return;
                                        const confirmed = await Swal.fire({
                                            title:
                                                t("inbox.delete_confirm_title") || "Delete chat?",
                                            text:
                                                t("inbox.delete_confirm_text") ||
                                                "Are you sure you want to delete this conversation?",
                                            icon: "warning",
                                            showCancelButton: true,
                                            confirmButtonText: t("common.yes") || "Yes",
                                            cancelButtonText: t("common.cancel") || "Cancel",
                                            confirmButtonColor: "hsl(var(--destructive))",
                                            cancelButtonColor: "hsl(var(--muted))",
                                        });
                                        if (!confirmed.isConfirmed) return;
                                        emitChat(chatClient, "chatDeleteConversation", {
                                            commonId: activeCommonId,
                                        });
                                        emitChat(chatClient, "leaveChat", {
                                            commonId: activeCommonId,
                                        });
                                        setActiveCommonId(null);
                                        setActivePeer(null);
                                        setMessages([]);
                                        loadInbox();
                                    }}
                                >
                                    {t("inbox.delete_chat") || "Delete"}
                                </Button>
                                )}
                            </div>
                        </div>
                        <div
                            ref={messagesScrollRef}
                            className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background p-3 sm:p-4"
                        >
                            <div className="mt-auto flex w-full flex-col gap-3">
                                {messages
                                    .filter((message) => !message.isDeleted)
                                    .map((message, index, visibleMessages) => {
                                    const mine = String(message.from) === myId;
                                    const messageDay = message.createdAt
                                        ? moment(message.createdAt).tz(companyTimezone).startOf("day")
                                        : null;
                                    const today = moment().tz(companyTimezone).startOf("day");
                                    const yesterday = moment()
                                        .tz(companyTimezone)
                                        .subtract(1, "day")
                                        .startOf("day");
                                    let dateLabel = "";
                                    if (messageDay) {
                                        if (messageDay.isSame(today)) {
                                            dateLabel = t("ticket.today") || "Today";
                                        } else if (messageDay.isSame(yesterday)) {
                                            dateLabel = t("ticket.yesterday") || "Yesterday";
                                        } else {
                                            dateLabel = formatDateInTimezone(
                                                message.createdAt,
                                                companyTimezone,
                                                "DD MMM YYYY"
                                            );
                                        }
                                    }
                                    const prevCreatedAt = visibleMessages[index - 1]?.createdAt;
                                    const showDateLabel =
                                        !!messageDay &&
                                        (index === 0 ||
                                            !prevCreatedAt ||
                                            !moment(prevCreatedAt)
                                                .tz(companyTimezone)
                                                .startOf("day")
                                                .isSame(messageDay));
                                    const messageTime = message.createdAt
                                        ? formatDateInTimezone(
                                              message.createdAt,
                                              companyTimezone,
                                              "hh:mm A"
                                          )
                                        : "";
                                    const replyData = message.replyMsg?.messageData;
                                    const replyMedia = replyData?.media?.[0];
                                    const replyMediaUrl = replyMedia
                                        ? mediaUrl(replyMedia.thumbnail || replyMedia.media)
                                        : "";
                                    const replyIsImage =
                                        !!replyMedia &&
                                        isImagePath(
                                            replyMedia.name || replyMedia.media,
                                            Number(replyData?.msgType)
                                        );
                                    const replyIsVideo =
                                        !!replyMedia &&
                                        isVideoPath(
                                            replyMedia.name || replyMedia.media,
                                            Number(replyData?.msgType)
                                        );
                                    const replyPreviewText =
                                        Number(replyData?.msgType) === MSG_TYPE.LOCATION
                                            ? t("inbox.location") || "Location"
                                            : replyData?.msg ||
                                        (replyMedia
                                            ? replyIsImage
                                                ? t("inbox.photo") || "Photo"
                                                : replyIsVideo
                                                  ? t("inbox.video") || "Video"
                                                  : t("inbox.media") || "Media"
                                            : "");
                                    const replyTargetId =
                                        message.replyMsgId ||
                                        (message.replyMsg?._id
                                            ? String(message.replyMsg._id)
                                            : null);
                                    return (
                                        <div key={message._id} className="flex w-full flex-col gap-3">
                                            {showDateLabel && (
                                                <div className="flex justify-center">
                                                    <span className="rounded-full bg-foreground/10 px-3 py-0.5 text-[11px] text-foreground/60">
                                                        {dateLabel}
                                                    </span>
                                                </div>
                                            )}
                                        <div
                                            ref={(node) => {
                                                messageRefs.current[message._id] = node;
                                            }}
                                            className={cn(
                                                "group relative flex w-full scroll-mt-4",
                                                mine ? "justify-end" : "justify-start"
                                            )}
                                        >
                                            <div
                                                className={cn(
                                                    "relative max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-sm transition-shadow duration-300 sm:max-w-[75%] sm:px-3.5",
                                                    mine
                                                        ? "rounded-br-md bg-primary text-white"
                                                        : "rounded-bl-md border border-border bg-card text-card-foreground",
                                                    highlightedMsgId === message._id &&
                                                        "ring-2 ring-accent ring-offset-2 ring-offset-background"
                                                )}
                                            >
                                                <div
                                                    className={cn(
                                                        "absolute -top-3 z-10 flex items-center gap-0.5 rounded-md border border-border bg-card px-1 py-0.5 shadow-md",
                                                        "opacity-0 pointer-events-none transition-opacity duration-150",
                                                        "group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100",
                                                        mine ? "end-1" : "start-1"
                                                    )}
                                                >
                                                    {!isStopped && (
                                                        <button
                                                            type="button"
                                                            title={t("inbox.reply") || "Reply"}
                                                            aria-label={t("inbox.reply") || "Reply"}
                                                            className="inline-flex h-6 w-6 items-center justify-center rounded text-foreground/70 hover:bg-foreground/10 hover:text-foreground"
                                                            onClick={() => {
                                                                setEditingId(null);
                                                                setReplyTo(message);
                                                            }}
                                                        >
                                                            <Reply className="h-3 w-3" />
                                                        </button>
                                                    )}
                                                    {mine && canEditMessage(message) && (
                                                        <button
                                                            type="button"
                                                            title={t("inbox.edit") || "Edit"}
                                                            aria-label={t("inbox.edit") || "Edit"}
                                                            className="inline-flex h-6 w-6 items-center justify-center rounded text-foreground/70 hover:bg-foreground/10 hover:text-foreground"
                                                            onClick={() => {
                                                                setReplyTo(null);
                                                                setEditingId(message._id);
                                                                setDraft(
                                                                    message.messageData?.msg || ""
                                                                );
                                                            }}
                                                        >
                                                            <Pencil className="h-3 w-3" />
                                                        </button>
                                                    )}
                                                    {mine && (
                                                        <button
                                                            type="button"
                                                            title={t("inbox.delete") || "Delete"}
                                                            aria-label={t("inbox.delete") || "Delete"}
                                                            className="inline-flex h-6 w-6 items-center justify-center rounded text-foreground/70 hover:bg-destructive/15 hover:text-destructive"
                                                            onClick={() =>
                                                                emitChat(
                                                                    chatClient,
                                                                    "chatDeleteMessage",
                                                                    { messageId: message._id }
                                                                )
                                                            }
                                                        >
                                                            <Trash2 className="h-3 w-3" />
                                                        </button>
                                                    )}
                                                </div>
                                                {(replyPreviewText || replyMediaUrl) && (
                                                    <button
                                                        type="button"
                                                        className={cn(
                                                            "mb-1.5 flex w-full items-center gap-2 rounded-md border-l-2 px-2 py-1 text-start text-[11px] transition-opacity hover:opacity-90",
                                                            mine
                                                                ? "border-white/60 bg-white/10 text-white/90"
                                                                : "border-primary/40 bg-background text-foreground/70",
                                                            replyTargetId
                                                                ? "cursor-pointer"
                                                                : "cursor-default"
                                                        )}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            scrollToMessage(replyTargetId);
                                                        }}
                                                        title={
                                                            t("inbox.go_to_message") ||
                                                            "Go to original message"
                                                        }
                                                    >
                                                        {replyMediaUrl && (replyIsImage || replyIsVideo) && (
                                                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded">
                                                                {replyIsVideo ? (
                                                                    <video
                                                                        src={replyMediaUrl}
                                                                        className="h-full w-full object-cover"
                                                                        muted
                                                                    />
                                                                ) : (
                                                                    // eslint-disable-next-line @next/next/no-img-element
                                                                    <img
                                                                        src={replyMediaUrl}
                                                                        alt=""
                                                                        className="h-full w-full object-cover"
                                                                    />
                                                                )}
                                                            </div>
                                                        )}
                                                        <div className="min-w-0 truncate">
                                                            {replyPreviewText}
                                                        </div>
                                                    </button>
                                                )}
                                                {!!message.messageData?.media?.length && (
                                                    <div className="mb-1.5 flex flex-col gap-2">
                                                        {message.messageData.media.map((item, idx) => {
                                                            const url = mediaUrl(item.media);
                                                            const type = Number(
                                                                message.messageData?.msgType
                                                            );
                                                            const name = item.name || "";
                                                            const isVideo = isVideoPath(
                                                                name || item.media,
                                                                type
                                                            );
                                                            const isAudio = isAudioPath(
                                                                name || item.media,
                                                                type
                                                            );
                                                            if (isVideo) {
                                                                return (
                                                                    <video
                                                                        key={`${message._id}-m-${idx}`}
                                                                        src={url}
                                                                        controls
                                                                        className="max-h-56 w-full rounded-lg bg-black/40"
                                                                    />
                                                                );
                                                            }
                                                            if (isAudio) {
                                                                return (
                                                                    <div
                                                                        key={`${message._id}-m-${idx}`}
                                                                        className="flex items-center gap-2 rounded-lg bg-black/10 px-2 py-1.5 dark:bg-white/10"
                                                                    >
                                                                        <FileAudio className="h-4 w-4 shrink-0" />
                                                                        <audio
                                                                            src={url}
                                                                            controls
                                                                            className="min-w-0 flex-1"
                                                                        />
                                                                    </div>
                                                                );
                                                            }
                                                            return (
                                                                <a
                                                                    key={`${message._id}-m-${idx}`}
                                                                    href={url}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="block overflow-hidden rounded-lg"
                                                                >
                                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                    <img
                                                                        src={url}
                                                                        alt={name || "image"}
                                                                        className="max-h-56 w-full object-cover"
                                                                    />
                                                                </a>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                                {Number(message.messageData?.msgType) === MSG_TYPE.LOCATION &&
                                                    message.messageData?.latitude != null &&
                                                    message.messageData?.longitude != null && (
                                                    <ChatLocationPreview
                                                        lat={Number(message.messageData.latitude)}
                                                        lng={Number(message.messageData.longitude)}
                                                    />
                                                )}
                                                {!!message.messageData?.msg && (
                                                    <div className="whitespace-pre-wrap break-words">
                                                        {message.messageData.msg}
                                                    </div>
                                                )}
                                                {(messageTime || message.editAt) && (
                                                    <div
                                                        className={cn(
                                                            "mt-1 flex items-center gap-1.5 text-[10px]",
                                                            mine
                                                                ? "justify-end text-white/70"
                                                                : "justify-start text-foreground/50"
                                                        )}
                                                    >
                                                        {message.editAt && (
                                                            <span>{t("inbox.edited") || "Edited"}</span>
                                                        )}
                                                        {messageTime && <span>{messageTime}</span>}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        </div>
                                    );
                                })}
                                <div ref={messagesEndRef} className="h-px w-full shrink-0" aria-hidden />
                            </div>
                        </div>
                        <div className="shrink-0 border-t border-border bg-card px-2 py-2 sm:px-3 sm:py-3">
                            {isStopped ? (
                                <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-center text-xs text-destructive sm:text-sm">
                                    {getStoppedConversationMessage(
                                        stopReason,
                                        myUserType,
                                        panelPeer?.userType,
                                        t
                                    )}
                                </p>
                            ) : (
                            <>
                            {editingId && (
                                <div className="mb-2 flex items-center justify-between rounded-md bg-foreground/5 px-3 py-1.5 text-xs text-foreground/70">
                                    <span>{t("inbox.editing") || "Editing message"}</span>
                                    <button
                                        type="button"
                                        className="font-medium text-foreground/80 hover:text-foreground"
                                        onClick={() => {
                                            setEditingId(null);
                                            setDraft("");
                                        }}
                                    >
                                        {t("common.cancel") || "Cancel"}
                                    </button>
                                </div>
                            )}
                            {replyTo && !editingId && (
                                <div className="mb-2 flex items-start justify-between gap-2 rounded-md border-l-2 border-primary bg-foreground/5 px-3 py-2 text-xs">
                                    <div className="flex min-w-0 items-center gap-2">
                                        {(() => {
                                            const m = replyTo.messageData?.media?.[0];
                                            if (!m) return null;
                                            const url = mediaUrl(m.thumbnail || m.media);
                                            const type = Number(replyTo.messageData?.msgType);
                                            const path = m.name || m.media;
                                            if (isImagePath(path, type)) {
                                                return (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img
                                                        src={url}
                                                        alt=""
                                                        className="h-10 w-10 shrink-0 rounded object-cover"
                                                    />
                                                );
                                            }
                                            if (isVideoPath(path, type)) {
                                                return (
                                                    <video
                                                        src={url}
                                                        className="h-10 w-10 shrink-0 rounded object-cover"
                                                        muted
                                                    />
                                                );
                                            }
                                            return null;
                                        })()}
                                        <div className="min-w-0">
                                            <div className="font-medium text-foreground/80">
                                                {t("inbox.reply") || "Reply"}
                                            </div>
                                            <div className="truncate text-foreground/60">
                                                {Number(replyTo.messageData?.msgType) === MSG_TYPE.LOCATION
                                                    ? t("inbox.location") || "Location"
                                                    : replyTo.messageData?.msg ||
                                                    (replyTo.messageData?.media?.length
                                                        ? isImagePath(
                                                              replyTo.messageData.media[0]?.name ||
                                                                  replyTo.messageData.media[0]?.media,
                                                              Number(replyTo.messageData.msgType)
                                                          )
                                                            ? t("inbox.photo") || "Photo"
                                                            : isVideoPath(
                                                                    replyTo.messageData.media[0]
                                                                        ?.name ||
                                                                        replyTo.messageData.media[0]
                                                                            ?.media,
                                                                    Number(replyTo.messageData.msgType)
                                                                )
                                                              ? t("inbox.video") || "Video"
                                                              : t("inbox.media") || "Media"
                                                        : "")}
                                            </div>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        className="shrink-0 rounded p-0.5 text-foreground/60 hover:bg-foreground/10 hover:text-foreground"
                                        aria-label={t("common.cancel") || "Cancel"}
                                        onClick={() => setReplyTo(null)}
                                    >
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            )}
                            {pendingMedia.length > 0 && (
                                <div className="mb-2 flex flex-wrap gap-2">
                                    {pendingMedia.map((item, index) => (
                                        <div
                                            key={`${item.name}-${index}`}
                                            className="relative h-16 w-16 overflow-hidden rounded-lg border border-border bg-foreground/5"
                                        >
                                            {item.kind === "image" ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={item.localUrl}
                                                    alt={item.name}
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : item.kind === "video" ? (
                                                <video
                                                    src={item.localUrl}
                                                    className="h-full w-full object-cover"
                                                    muted
                                                />
                                            ) : (
                                                <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 p-1 text-[9px]">
                                                    <FileAudio className="h-4 w-4" />
                                                    <span className="truncate">{item.name}</span>
                                                </div>
                                            )}
                                            <button
                                                type="button"
                                                className="absolute end-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white"
                                                onClick={() => removePendingMedia(index)}
                                                aria-label={t("inbox.delete") || "Delete"}
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <input
                                ref={fileInputRef}
                                type="file"
                                className="hidden"
                                multiple
                                accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm,audio/mp4"
                                onChange={handlePickFiles}
                            />
                            <div className="flex items-end gap-2">
                                <Button
                                    type="button"
                                    size="icon-lg"
                                    variant="lightPrimary"
                                    className="shrink-0 rounded-xl"
                                    disabled={uploading || Boolean(editingId)}
                                    onClick={() => fileInputRef.current?.click()}
                                    aria-label={t("inbox.attach") || "Attach"}
                                >
                                    {uploading ? (
                                        <Loader className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Plus className="h-4 w-4" />
                                    )}
                                </Button>
                                <Button
                                    type="button"
                                    size="icon-lg"
                                    variant="lightPrimary"
                                    className="shrink-0 rounded-xl"
                                    disabled={uploading || sharingLocation || Boolean(editingId)}
                                    onClick={shareLocation}
                                    aria-label={t("inbox.share_location") || "Share location"}
                                >
                                    {sharingLocation ? (
                                        <Loader className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <MapPin className="h-4 w-4" />
                                    )}
                                </Button>
                                <Textarea
                                    value={draft}
                                    disabled={uploading}
                                    rows={1}
                                    maxLength={CHAT_MESSAGE_MAX_LENGTH}
                                    onChange={(e) => setDraft(e.target.value)}
                                    placeholder={t("inbox.type_message") || "Type a message"}
                                    className="min-h-10 max-h-32 flex-1 resize-none overflow-y-auto rounded-xl border-border bg-foreground/5 px-3 py-2.5 text-sm leading-5 placeholder:text-foreground/40 focus-visible:ring-1 focus-visible:ring-ring"
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                            e.preventDefault();
                                            sendOrEdit();
                                        }
                                    }}
                                />
                                <Button
                                    type="button"
                                    size="icon-lg"
                                    variant="lightPrimary"
                                    className="shrink-0 rounded-xl"
                                    disabled={
                                        uploading ||
                                        (!draft.trim() && pendingMedia.length === 0)
                                    }
                                    onClick={sendOrEdit}
                                    aria-label={t("inbox.send") || "Send"}
                                >
                                    <Send className="h-4 w-4" />
                                </Button>
                            </div>
                            </>
                            )}
                        </div>
                    </>
                )}
            </section>
            <ChatLocationMapModal
                open={locationMapOpen}
                loading={sharingLocation}
                position={locationPoint}
                onClose={closeLocationMap}
                onSubmit={submitSharedLocation}
                t={t}
            />
        </div>
    );
}
