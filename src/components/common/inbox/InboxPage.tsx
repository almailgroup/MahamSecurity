"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { SocketContext } from "@/context/SocketProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
    ChatMessage,
    ChatSystemEvent,
    InboxContact,
    InboxGroupMeta,
    InboxThread,
    emitChat,
    isGroupThread,
    onChat,
} from "@/helpers/inboxSocketHelper";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { generateS3Thumbnail } from "@/aws/fileUpload";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";
import { cn } from "@/lib/utils";
import {
    MessageSquare,
    MessageSquarePlus,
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
    FileText,
    FileImage,
    ArrowLeft,
    Users,
    UserMinus,
    UserPlus,
    Check,
    Camera,
    ImagePlus,
    Info,
} from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import IconPdf from "@/components/icons/IconPdf";
import IconDoc from "@/components/icons/IconDoc";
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
const MAX_PDF_SIZE = 30 * 1024 * 1024;
const MAX_DOC_SIZE = 30 * 1024 * 1024;
const IMAGE_BASE = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const MSG_TYPE = {
    TEXT: 1,
    IMAGE: 2,
    VIDEO: 3,
    AUDIO: 4,
    MULTIPLE: 5,
    LOCATION: 6,
    SYSTEM: 7,
    PDF: 8,
    DOCUMENT: 9,
} as const;

type AttachKind = "media" | "pdf" | "document";

type PendingMedia = {
    localUrl: string;
    kind: "image" | "video" | "audio" | "pdf" | "doc";
    file: File;
    uploadedPath?: string;
    /** S3 thumbnail key for image/video (chat/.../thumbnail/{name}.webp) */
    thumbnailPath?: string | null;
    name: string;
};

const isValidMediaPath = (path?: string | null) => {
    const value = String(path || "").trim();
    if (!value) return false;
    const lower = value.toLowerCase();
    return lower !== "null" && lower !== "undefined";
};

const mediaUrl = (path?: string | null) => {
    if (!isValidMediaPath(path)) return "";
    const value = String(path).trim();
    if (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("blob:")) {
        return value;
    }
    return `${IMAGE_BASE.replace(/\/$/, "")}/${value.replace(/^\//, "")}`;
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
    onOpen,
}: {
    name?: string | null;
    profileImage?: string | null;
    className?: string;
    onOpen?: (src: string) => void;
}) => {
    // Prefer derived thumbnail for small avatars; click opens original via onOpen
    const thumbKey = profileImage ? buildS3ThumbnailKey(profileImage) : null;
    const originalSrc = mediaUrl(profileImage);
    const src = s3PublicUrl(thumbKey) || originalSrc;
    const initials = getInitials(name);
    const clickable = Boolean(originalSrc && onOpen);
    return (
        <button
            type="button"
            className={cn(
                "shrink-0 rounded-full p-0",
                clickable ? "cursor-pointer" : "cursor-default"
            )}
            onClick={(e) => {
                e.stopPropagation();
                // Preview opens original; avatar displays thumbnail
                if (originalSrc && onOpen) onOpen(originalSrc);
            }}
            disabled={!clickable}
            aria-label={name || "Profile"}
            title={clickable ? name || undefined : undefined}
        >
            {/* Remount only when image src changes/clears (Radix blank state). Do not key on name — that remounts every keystroke in edit modals. */}
            <Avatar
                key={src || "no-image"}
                className={cn(
                    "h-9 w-9 shrink-0 border border-border bg-muted ring-1 ring-foreground/20",
                    className
                )}
            >
                {src ? <AvatarImage src={src} alt={name || ""} /> : null}
                <AvatarFallback
                    delayMs={0}
                    className="flex h-full w-full items-center justify-center bg-foreground/15 text-[10px] font-semibold leading-none text-foreground"
                >
                    {initials}
                </AvatarFallback>
            </Avatar>
        </button>
    );
};

const isPdfFile = (file: File) =>
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
const isDocFile = (file: File) =>
    file.type === "application/msword" ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    [".doc", ".docx"].some((ext) => file.name.toLowerCase().endsWith(ext));

const detectKind = (file: File): PendingMedia["kind"] | null => {
    if (file.type.startsWith("image/")) return "image";
    if (file.type.startsWith("video/")) return "video";
    if (file.type.startsWith("audio/")) return "audio";
    if (isPdfFile(file)) return "pdf";
    if (isDocFile(file)) return "doc";
    return null;
};

const msgTypeFromKind = (kind: PendingMedia["kind"]) => {
    if (kind === "video") return MSG_TYPE.VIDEO;
    if (kind === "audio") return MSG_TYPE.AUDIO;
    if (kind === "pdf") return MSG_TYPE.PDF;
    if (kind === "doc") return MSG_TYPE.DOCUMENT;
    return MSG_TYPE.IMAGE;
};

const isVideoPath = (nameOrPath?: string | null, msgType?: number) =>
    // MULTIPLE: classify each file by extension only
    (msgType === MSG_TYPE.VIDEO) ||
    /\.(mp4|webm|mov|mkv)(\?|$)/i.test(nameOrPath || "");

const isAudioPath = (nameOrPath?: string | null, msgType?: number) =>
    (msgType === MSG_TYPE.AUDIO) ||
    /\.(mp3|wav|ogg|m4a|aac)(\?|$)/i.test(nameOrPath || "");

const isPdfPath = (nameOrPath?: string | null, msgType?: number) =>
    (msgType === MSG_TYPE.PDF) || /\.pdf(\?|$)/i.test(nameOrPath || "");

const isDocPath = (nameOrPath?: string | null, msgType?: number) =>
    (msgType === MSG_TYPE.DOCUMENT) || /\.docx?(\?|$)/i.test(nameOrPath || "");

const isImagePath = (nameOrPath?: string | null, msgType?: number) =>
    (msgType === MSG_TYPE.IMAGE) ||
    (!isVideoPath(nameOrPath, msgType) &&
        !isAudioPath(nameOrPath, msgType) &&
        !isPdfPath(nameOrPath, msgType) &&
        !isDocPath(nameOrPath, msgType) &&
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

const GROUP_CREATOR_USER_TYPES = [
    UserType.ADMIN,
    UserType.SUB_ADMIN,
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
];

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

const formatSiteManagementLabel = (
    siteManagementName: string | null | undefined,
    t: (key: string, options?: Record<string, unknown>) => string
) => {
    const name = String(siteManagementName || "").trim();
    if (!name) return "";
    return (
        t("inbox.site_label", { name }) ||
        `${t("roles.site_management") || "Site"}: ${name}`
    );
};

const formatSystemEventText = (
    event: ChatSystemEvent | null | undefined,
    fallbackMsg: string | undefined,
    myId: string,
    t: (key: string, options?: Record<string, unknown>) => string
) => {
    if (!event?.kind) return fallbackMsg || "";
    const you = t("inbox.you") || "You";
    const actorLabel =
        String(event.actorId) === myId ? you : event.actorName?.trim() || you;
    const targetLabels = (event.targetNames || []).map((name, idx) => {
        const id = event.targetIds?.[idx];
        if (id && String(id) === myId) return you;
        return String(name || "").trim() || you;
    });
    if (event.kind === "member_added") {
        return (
            t("inbox.system_member_added", {
                actor: actorLabel,
                targets: targetLabels.join(", "),
            }) || `${actorLabel} added ${targetLabels.join(", ")}`
        );
    }
    if (event.kind === "member_removed") {
        return (
            t("inbox.system_member_removed", {
                actor: actorLabel,
                target: targetLabels[0] || "",
            }) || `${actorLabel} removed ${targetLabels[0] || ""}`
        );
    }
    return (
        t("inbox.system_member_left", { actor: actorLabel }) ||
        `${actorLabel} left`
    );
};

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
    const [inboxFilter, setInboxFilter] = useState<"all" | "unread" | "group">("all");
    const [showContacts, setShowContacts] = useState(false);
    const [showCreateGroup, setShowCreateGroup] = useState(false);
    const [showEditGroup, setShowEditGroup] = useState(false);
    const [showGroupInfo, setShowGroupInfo] = useState(false);
    const [groupName, setGroupName] = useState("");
    const [groupDescription, setGroupDescription] = useState("");
    const [editGroupName, setEditGroupName] = useState("");
    const [editGroupDescription, setEditGroupDescription] = useState("");
    const [editGroupImage, setEditGroupImage] = useState<string | null>(null);
    const [editGroupImageFile, setEditGroupImageFile] = useState<File | null>(null);
    const [editGroupImageLocal, setEditGroupImageLocal] = useState<string | null>(null);
    const [groupEligibleContacts, setGroupEligibleContacts] = useState<InboxContact[]>([]);
    const [groupEligibleSearch, setGroupEligibleSearch] = useState("");
    const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState<Set<string>>(
        () => new Set()
    );
    const [creatingGroup, setCreatingGroup] = useState(false);
    const [savingGroup, setSavingGroup] = useState(false);
    const [createGroupNameError, setCreateGroupNameError] = useState("");
    const [createGroupMembersError, setCreateGroupMembersError] = useState("");
    const [editGroupNameError, setEditGroupNameError] = useState("");
    const groupImageInputRef = useRef<HTMLInputElement>(null);
    const [activeGroup, setActiveGroup] = useState<InboxGroupMeta | null>(null);
    const [activeIsGroupAdmin, setActiveIsGroupAdmin] = useState(false);
    const [showMembersPanel, setShowMembersPanel] = useState(false);
    const [showAddMembersModal, setShowAddMembersModal] = useState(false);
    const [addingGroupMembers, setAddingGroupMembers] = useState(false);
    const [groupMembers, setGroupMembers] = useState<InboxContact[]>([]);
    const [groupMembersLoading, setGroupMembersLoading] = useState(false);
    const [addMemberSelection, setAddMemberSelection] = useState<Set<string>>(() => new Set());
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
    const [attachKind, setAttachKind] = useState<AttachKind>("media");
    const [uploading, setUploading] = useState(false);
    const [sharingLocation, setSharingLocation] = useState(false);
    const [locationMapOpen, setLocationMapOpen] = useState(false);
    const [locationPoint, setLocationPoint] = useState<{ lat: number; lng: number } | null>(null);
    const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
    const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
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
    const groupEligibleSearchRef = useRef("");

    activeCommonIdRef.current = activeCommonId;
    activePeerRef.current = activePeer;
    draftPeerRef.current = draftPeer;
    messagesRef.current = messages;
    contactSearchRef.current = contactSearch;
    showContactsRef.current = showContacts;
    groupEligibleSearchRef.current = groupEligibleSearch;

    const canCreateGroup = useMemo(
        () => GROUP_CREATOR_USER_TYPES.includes(myUserType),
        [myUserType]
    );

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

    const loadGroupEligibleContacts = useCallback(
        (search?: string) => {
            const term = search?.trim() || "";
            groupEligibleSearchRef.current = term;
            emitChat(chatClient, "chatGroupEligibleContacts", {
                search: term || undefined,
                page: 1,
                limit: 50,
            });
        },
        [chatClient]
    );

    const loadGroupMembers = useCallback(
        (commonId: string) => {
            setGroupMembersLoading(true);
            emitChat(chatClient, "chatGetGroupMembers", { commonId });
        },
        [chatClient]
    );

    const closeGroupRemovedChat = useCallback(
        (commonId?: string) => {
            if (!commonId || activeCommonIdRef.current !== commonId) return;
            emitChat(chatClient, "leaveChat", { commonId });
            setActiveCommonId(null);
            setActivePeer(null);
            setActiveGroup(null);
            setActiveIsGroupAdmin(false);
            setShowMembersPanel(false);
            setGroupMembers([]);
            setMessages([]);
            setEditingId(null);
            setReplyTo(null);
            setDraft("");
            clearPendingMedia();
        },
        [chatClient, clearPendingMedia]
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
                        const groupChat = isGroupThread(activeRow);
                        setIsStopped(groupChat ? false : Boolean(activeRow.isStopped));
                        setStopReason(groupChat ? null : activeRow.stopReason || null);
                        if (groupChat) {
                            setActiveGroup(activeRow.group || null);
                            setActiveIsGroupAdmin(Boolean(activeRow.isGroupAdmin));
                        }
                        if ((activeRow.unreadCount || 0) > 0) {
                            emitChat(chatClient, "chatRead", { commonId: activeId });
                        }
                    }
                }
            }),
            onChat(
                chatClient,
                "chatGroupEligibleContacts",
                (payload: { data?: InboxContact[]; search?: string }) => {
                    const incoming = (payload?.search ?? "").trim();
                    if (incoming !== groupEligibleSearchRef.current.trim()) return;
                    setGroupEligibleContacts(payload?.data || []);
                }
            ),
            onChat(
                chatClient,
                "chatGroupMembers",
                (payload: {
                    group?: InboxGroupMeta;
                    members?: InboxContact[];
                    isGroupAdmin?: boolean;
                }) => {
                    setGroupMembersLoading(false);
                    if (payload?.group) setActiveGroup(payload.group);
                    setGroupMembers(payload?.members || []);
                    setActiveIsGroupAdmin(Boolean(payload?.isGroupAdmin));
                }
            ),
            onChat(chatClient, "chatGroupCreated", () => {
                setCreatingGroup(false);
                setShowCreateGroup(false);
                setGroupName("");
                setGroupDescription("");
                setSelectedGroupMemberIds(new Set());
                setGroupEligibleSearch("");
                setGroupEligibleContacts([]);
                setCreateGroupNameError("");
                setCreateGroupMembersError("");
                toast.success(t("inbox.group_created") || "Group created.");
                loadInbox();
            }),
            onChat(
                chatClient,
                "chatGroupUpdated",
                (payload?: {
                    group?: InboxGroupMeta;
                    commonId?: string;
                    saved?: boolean;
                }) => {
                    if (payload?.group) {
                        const nextGroup = {
                            ...payload.group,
                            image: payload.group.image || null,
                        };
                        setActiveGroup((prev) =>
                            prev && payload.commonId === prev.commonId
                                ? { ...prev, ...nextGroup }
                                : prev
                        );
                        setThreads((prev) =>
                            prev.map((row) =>
                                row.commonId === payload.commonId
                                    ? {
                                          ...row,
                                          group: row.group
                                              ? { ...row.group, ...nextGroup }
                                              : nextGroup,
                                      }
                                    : row
                            )
                        );
                    }
                    if (payload?.saved) {
                        setSavingGroup(false);
                        setShowEditGroup(false);
                        setEditGroupNameError("");
                        toast.success(t("inbox.group_updated") || "Group updated.");
                    }
                    loadInbox();
                }
            ),
            onChat(chatClient, "chatGroupDeleted", (payload?: { commonId?: string }) => {
                closeGroupRemovedChat(payload?.commonId);
                loadInbox();
            }),
            onChat(
                chatClient,
                "chatGroupRemoved",
                (payload?: { commonId?: string; left?: boolean }) => {
                    closeGroupRemovedChat(payload?.commonId);
                    loadInbox();
                    if (payload?.left) {
                        toast.success(t("inbox.group_left") || "You left the group.");
                    }
                }
            ),
            onChat(
                chatClient,
                "chatGroupMembersUpdated",
                (payload?: { commonId?: string }) => {
                    loadInbox();
                    const activeId = activeCommonIdRef.current;
                    if (activeId && payload?.commonId === activeId) {
                        loadGroupMembers(activeId);
                    }
                }
            ),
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
                    const commonId = payload?.conversation?.commonId;
                    const groupChat = Boolean(commonId?.startsWith("group_"));
                    const stopped = groupChat
                        ? false
                        : Boolean(payload?.conversation?.isStopped);
                    const reason = groupChat
                        ? null
                        : payload?.conversation?.stopReason || null;
                    setIsStopped(stopped);
                    setStopReason(reason);
                    if (stopped && commonId) {
                        setThreads((prev) =>
                            prev.map((row) =>
                                row.commonId === commonId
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
                    setCreatingGroup(false);
                    setSavingGroup(false);
                    const key = payload?.error || "inbox.error";
                    const translated = t(key);
                    const message =
                        translated !== key
                            ? translated
                            : payload?.message || t("inbox.error") || "Chat error";
                    if (
                        payload?.event === "chatCreateGroup" &&
                        (key === "chat.group_name_required" ||
                            key === "chat.group_name_min" ||
                            key === "chat.group_name_max" ||
                            key === "chat.group_min_members" ||
                            key === "inbox.group_min_members")
                    ) {
                        if (
                            key === "chat.group_name_required" ||
                            key === "chat.group_name_min" ||
                            key === "chat.group_name_max"
                        ) {
                            setCreateGroupNameError(message);
                        } else {
                            setCreateGroupMembersError(message);
                        }
                        return;
                    }
                    if (
                        payload?.event === "chatUpdateGroup" &&
                        (key === "chat.group_name_required" ||
                            key === "chat.group_name_min" ||
                            key === "chat.group_name_max")
                    ) {
                        setEditGroupNameError(message);
                        return;
                    }
                    toast.error(message, { toastId: `chat-error-${key}` });
                }
            ),
        ];

        loadInbox();

        return () => {
            offs.forEach((off) => off());
        };
    }, [
        chatClient,
        connected,
        loadInbox,
        loadContacts,
        loadGroupMembers,
        closeGroupRemovedChat,
        myId,
        t,
    ]);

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
        setActiveGroup(null);
        setActiveIsGroupAdmin(false);
        setShowMembersPanel(false);
        setGroupMembers([]);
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
        const groupChat = isGroupThread(thread);
        setActivePeer(groupChat ? null : thread.peer || null);
        setActiveGroup(groupChat ? thread.group || null : null);
        setActiveIsGroupAdmin(Boolean(thread.isGroupAdmin));
        setShowMembersPanel(false);
        setGroupMembers([]);
        // Groups ignore peer-stop flags from 1:1 chat lifecycle.
        setIsStopped(groupChat ? false : Boolean(thread.isStopped));
        setStopReason(groupChat ? null : thread.stopReason || null);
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
        // Load members so sender avatars/names resolve even if message payload lacks them.
        if (groupChat) {
            loadGroupMembers(thread.commonId);
        }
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
        setActiveGroup(null);
        setActiveIsGroupAdmin(false);
        setShowMembersPanel(false);
    };

    const toggleGroupMemberSelection = (contactId: string) => {
        setSelectedGroupMemberIds((prev) => {
            const next = new Set(prev);
            if (next.has(contactId)) next.delete(contactId);
            else next.add(contactId);
            if (next.size > 0) setCreateGroupMembersError("");
            return next;
        });
    };

    const toggleAddMemberSelection = (contactId: string) => {
        setAddMemberSelection((prev) => {
            const next = new Set(prev);
            if (next.has(contactId)) next.delete(contactId);
            else next.add(contactId);
            return next;
        });
    };

    const closeCreateGroupModal = useCallback(() => {
        setShowCreateGroup(false);
        setGroupName("");
        setGroupDescription("");
        setSelectedGroupMemberIds(new Set());
        setGroupEligibleSearch("");
        setGroupEligibleContacts([]);
        setCreatingGroup(false);
        setCreateGroupNameError("");
        setCreateGroupMembersError("");
    }, []);

    useHeadlessDialogEscapeClose(showCreateGroup, closeCreateGroupModal);

    const clearEditGroupImageLocal = useCallback(() => {
        setEditGroupImageLocal((prev) => {
            if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
            return null;
        });
        setEditGroupImageFile(null);
    }, []);

    const closeEditGroupModal = useCallback(() => {
        setShowEditGroup(false);
        setEditGroupName("");
        setEditGroupDescription("");
        setEditGroupImage(null);
        clearEditGroupImageLocal();
        setEditGroupNameError("");
        setSavingGroup(false);
        if (groupImageInputRef.current) groupImageInputRef.current.value = "";
    }, [clearEditGroupImageLocal]);

    useHeadlessDialogEscapeClose(showEditGroup, closeEditGroupModal);

    const openEditGroupModal = () => {
        if (!activeGroup) return;
        setEditGroupName(activeGroup.name || "");
        setEditGroupDescription(activeGroup.description || "");
        setEditGroupImage(activeGroup.image || null);
        clearEditGroupImageLocal();
        setEditGroupNameError("");
        setSavingGroup(false);
        setShowEditGroup(true);
    };

    const handleEditGroupImagePick = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            toast.error(t("inbox.invalid_media_type") || "Only image files are allowed.");
            return;
        }
        if (file.size > MAX_IMAGE_SIZE) {
            toast.error(
                t("inbox.image_too_large") ||
                    `Image must be under ${Math.round(MAX_IMAGE_SIZE / (1024 * 1024))}MB.`
            );
            return;
        }
        clearEditGroupImageLocal();
        setEditGroupImageFile(file);
        setEditGroupImageLocal(URL.createObjectURL(file));
    };

    const removeEditGroupImage = () => {
        setEditGroupImage(null);
        clearEditGroupImageLocal();
    };

    const submitEditGroup = async () => {
        if (!activeCommonId) return;
        const name = editGroupName.trim();
        if (!name) {
            setEditGroupNameError(t("chat.group_name_required") || "Group name is required.");
            return;
        }
        if (name.length < 3) {
            setEditGroupNameError(
                t("chat.group_name_min") || "Group name must be at least 3 characters."
            );
            return;
        }
        if (name.length > 100) {
            setEditGroupNameError(
                t("chat.group_name_max") || "Group name must be at most 100 characters."
            );
            return;
        }
        setEditGroupNameError("");
        setSavingGroup(true);
        try {
            let imagePath: string | null = editGroupImage;
            if (editGroupImageFile) {
                const uploaded = await uploadS3File(editGroupImageFile, "profile");
                imagePath =
                    typeof uploaded === "string"
                        ? uploaded
                        : uploaded?.path || uploaded?.[0]?.path || null;
                if (imagePath) {
                    const thumb = await generateS3Thumbnail(imagePath);
                    if (!thumb.success) {
                        console.warn("Chat group image thumbnail failed:", thumb.error);
                    }
                }
            }
            emitChat(chatClient, "chatUpdateGroup", {
                commonId: activeCommonId,
                name,
                description: editGroupDescription.trim() || null,
                image: imagePath,
            });
        } catch (error: any) {
            setSavingGroup(false);
            toast.error(
                error?.message || t("common.failed_to_upload") || "Failed to upload image."
            );
        }
    };

    const openCreateGroupModal = () => {
        setShowContacts(false);
        setShowCreateGroup(true);
        setGroupName("");
        setGroupDescription("");
        setSelectedGroupMemberIds(new Set());
        setGroupEligibleSearch("");
        setCreatingGroup(false);
        setCreateGroupNameError("");
        setCreateGroupMembersError("");
        loadGroupEligibleContacts("");
    };

    const submitCreateGroup = () => {
        const name = groupName.trim();
        let hasError = false;
        if (!name) {
            setCreateGroupNameError(t("chat.group_name_required") || "Group name is required.");
            hasError = true;
        } else if (name.length < 3) {
            setCreateGroupNameError(
                t("chat.group_name_min") || "Group name must be at least 3 characters."
            );
            hasError = true;
        } else if (name.length > 100) {
            setCreateGroupNameError(
                t("chat.group_name_max") || "Group name must be at most 100 characters."
            );
            hasError = true;
        } else {
            setCreateGroupNameError("");
        }
        if (selectedGroupMemberIds.size < 1) {
            setCreateGroupMembersError(
                t("inbox.group_min_members") || "Select at least one member."
            );
            hasError = true;
        } else {
            setCreateGroupMembersError("");
        }
        if (hasError) return;

        setCreatingGroup(true);
        emitChat(chatClient, "chatCreateGroup", {
            name,
            description: groupDescription.trim() || undefined,
            memberIds: Array.from(selectedGroupMemberIds),
        });
    };

    const closeAddMembersModal = useCallback(() => {
        setShowAddMembersModal(false);
        setAddMemberSelection(new Set());
        setGroupEligibleSearch("");
        setAddingGroupMembers(false);
    }, []);

    useHeadlessDialogEscapeClose(showAddMembersModal, closeAddMembersModal);

    const openAddMembersModal = () => {
        setAddMemberSelection(new Set());
        setGroupEligibleSearch("");
        setAddingGroupMembers(false);
        setShowAddMembersModal(true);
        loadGroupEligibleContacts("");
    };

    const submitAddGroupMembers = () => {
        if (!activeCommonId || addMemberSelection.size < 1) return;
        setAddingGroupMembers(true);
        emitChat(chatClient, "chatAddGroupMembers", {
            commonId: activeCommonId,
            memberIds: Array.from(addMemberSelection),
        });
        setAddMemberSelection(new Set());
        setShowAddMembersModal(false);
        setAddingGroupMembers(false);
        if (activeCommonId) loadGroupMembers(activeCommonId);
    };

    const openFilePicker = (kind: AttachKind) => {
        setAttachKind(kind);
        requestAnimationFrame(() => {
            if (!fileInputRef.current) return;
            if (kind === "pdf") {
                fileInputRef.current.accept = ".pdf,application/pdf";
            } else if (kind === "document") {
                fileInputRef.current.accept =
                    ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            } else {
                fileInputRef.current.accept =
                    "image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm,audio/mp4";
            }
            fileInputRef.current.value = "";
            fileInputRef.current.click();
        });
    };

    const handlePickFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        event.target.value = "";
        if (!files.length || isStopped || editingId) return;
        const pickerKind = attachKind;

        if (pendingMedia.length + files.length > MAX_CHAT_FILES) {
            toast.error(t("inbox.max_files") || `You can upload up to ${MAX_CHAT_FILES} files.`);
            return;
        }

        for (const file of files) {
            const kind = detectKind(file);
            const allowedForPicker =
                pickerKind === "pdf"
                    ? kind === "pdf"
                    : pickerKind === "document"
                      ? kind === "doc"
                      : kind === "image" || kind === "video" || kind === "audio";
            if (!kind || !allowedForPicker) {
                toast.error(
                    pickerKind === "pdf"
                        ? t("inbox.invalid_pdf_type") || "Only PDF files are allowed."
                        : pickerKind === "document"
                          ? t("inbox.invalid_document_type") || "Only DOC and DOCX files are allowed."
                          : t("inbox.invalid_media_type") ||
                            "Only image, video, or audio files are allowed."
                );
                return;
            }
            const max =
                kind === "image"
                    ? MAX_IMAGE_SIZE
                    : kind === "video"
                      ? MAX_VIDEO_SIZE
                      : kind === "audio"
                        ? MAX_AUDIO_SIZE
                        : kind === "pdf"
                          ? MAX_PDF_SIZE
                          : MAX_DOC_SIZE;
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

            const withThumbnails = await Promise.all(
                staged.map(async (item, i) => {
                    const uploadedPath = paths[i];
                    let thumbnailPath: string | null = null;
                    if (item.kind === "image" || item.kind === "video") {
                        const thumb = await generateS3Thumbnail(uploadedPath);
                        if (thumb.success) {
                            thumbnailPath = thumb.s3Key;
                        } else {
                            console.warn("Chat media thumbnail failed:", thumb.error);
                        }
                    }
                    return { ...item, uploadedPath, thumbnailPath };
                })
            );

            setPendingMedia((prev) => [...prev, ...withThumbnails]);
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
        const group = activeGroup;
        if ((!peer && !group) || isStopped || uploading) return;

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
            thumbnail: m.thumbnailPath ?? null,
            caption: "",
        }));
        const msgType =
            media.length > 1
                ? MSG_TYPE.MULTIPLE
                : media.length === 1
                  ? msgTypeFromKind(pendingMedia[0].kind)
                  : MSG_TYPE.TEXT;

        const toId = group ? group._id : peer!._id;
        forceScrollBottomRef.current = true;
        emitChat(chatClient, replyTo ? "chatReply" : "chatSend", {
            to: toId,
            commonId: activeCommonId || group?.commonId || undefined,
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
        const group = activeGroup;
        if ((!peer && !group) || isStopped || uploading || sharingLocation || editingId) return;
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
        const group = activeGroup;
        if ((!peer && !group) || !locationPoint) return;
        forceScrollBottomRef.current = true;
        emitChat(chatClient, "chatSend", {
            to: group ? group._id : peer!._id,
            commonId: activeCommonId || group?.commonId || undefined,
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
    const filteredThreads = useMemo(() => {
        if (inboxFilter === "unread") {
            return threads.filter((thread) => (thread.unreadCount || 0) > 0);
        }
        if (inboxFilter === "group") {
            return threads.filter((thread) => isGroupThread(thread));
        }
        return threads;
    }, [threads, inboxFilter]);

    const groupThreads = useMemo(
        () => filteredThreads.filter((thread) => isGroupThread(thread)),
        [filteredThreads]
    );
    const directThreads = useMemo(
        () =>
            inboxFilter === "group"
                ? []
                : filteredThreads.filter((thread) => !isGroupThread(thread)),
        [filteredThreads, inboxFilter]
    );
    const threadGroups = useMemo(
        () => groupByChatRole(directThreads, (thread) => thread.peer?.userType, t),
        [directThreads, t]
    );
    const hasFilteredConversations = filteredThreads.length > 0;

    const isActiveGroupAdmin = Boolean(
        activeGroup &&
            (activeIsGroupAdmin || String(activeGroup.createdBy) === myId)
    );

    const currentMemberIds = useMemo(
        () => new Set(groupMembers.map((m) => String(m._id))),
        [groupMembers]
    );

    const addMemberCandidates = useMemo(() => {
        return groupEligibleContacts.filter((c) => !currentMemberIds.has(String(c._id)));
    }, [groupEligibleContacts, currentMemberIds]);

    const groupEligibleContactGroups = useMemo(
        () => groupByChatRole(groupEligibleContacts, (contact) => contact.userType, t),
        [groupEligibleContacts, t]
    );

    const addMemberCandidateGroups = useMemo(
        () => groupByChatRole(addMemberCandidates, (contact) => contact.userType, t),
        [addMemberCandidates, t]
    );

    const renderThreadPreview = (thread: InboxThread) => {
        // Group chats never use 1:1 peer-stop copy (e.g. "user deleted").
        if (thread.isStopped && !isGroupThread(thread)) {
            return getStoppedConversationMessage(
                thread.stopReason,
                myUserType,
                thread.peer?.userType,
                t
            );
        }
        if (Number(thread.lastMessage?.messageData?.msgType) === MSG_TYPE.LOCATION) {
            return t("inbox.location") || "Location";
        }
        if (Number(thread.lastMessage?.messageData?.msgType) === MSG_TYPE.SYSTEM) {
            return formatSystemEventText(
                thread.lastMessage?.messageData?.systemEvent,
                thread.lastMessage?.messageData?.msg,
                myId,
                t
            );
        }
        if (thread.lastMessage?.messageData?.msg) {
            return thread.lastMessage.messageData.msg;
        }
        if (thread.lastMessage?.messageData?.media?.length) {
            const lastType = Number(thread.lastMessage.messageData.msgType);
            if (lastType === MSG_TYPE.PDF) return t("inbox.pdf") || "PDF";
            if (lastType === MSG_TYPE.DOCUMENT) return t("inbox.document") || "Document";
            return t("inbox.media") || "Media";
        }
        if (isGroupThread(thread)) {
            return thread.group?.description || "";
        }
        return thread.peer?.email || thread.peer?.mobile || "";
    };

    // Mobile: list OR chat (not both). Desktop: side-by-side.
    const panelPeer = activePeer || draftPeer;
    const isGroupChat = Boolean(activeGroup);
    const mobileShowChat = Boolean(panelPeer || activeGroup);

    return (
        <div className="flex h-[calc(100dvh-9rem)] min-h-[360px] overflow-hidden rounded-lg border border-border bg-card sm:h-[calc(100vh-10rem)] sm:min-h-[480px]">
            <aside
                className={cn(
                    "flex w-full flex-col border-border md:max-w-xs md:border-r md:w-80",
                    mobileShowChat ? "hidden md:flex" : "flex"
                )}
            >
                <div className="space-y-2 border-b border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 font-medium leading-tight">
                            {showContacts
                                ? t("inbox.new_chat") || "New chat"
                                : t("inbox.conversations") || "Conversations"}
                        </div>
                        {showContacts ? (
                            <Button
                                size="sm"
                                variant="outline"
                                className="shrink-0"
                                onClick={() => {
                                    setShowContacts(false);
                                    setContactSearch("");
                                    setDraftPeer(null);
                                }}
                            >
                                {t("common.back") || "Back"}
                            </Button>
                        ) : null}
                    </div>
                    {!showContacts ? (
                        <div
                            className={cn(
                                "grid gap-2",
                                canCreateGroup ? "grid-cols-2" : "grid-cols-1"
                            )}
                        >
                            {canCreateGroup ? (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="w-full px-2"
                                    onClick={openCreateGroupModal}
                                >
                                    <UserPlus className="me-1.5 h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate">
                                        {t("inbox.group_create") || "Create group"}
                                    </span>
                                </Button>
                            ) : null}
                            <Button
                                size="sm"
                                variant="outline"
                                className="w-full px-2"
                                onClick={() => {
                                    closeActiveChat();
                                    setShowContacts(true);
                                    loadContacts(contactSearch);
                                }}
                            >
                                <MessageSquarePlus className="me-1.5 h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">
                                    {t("inbox.new_chat") || "New chat"}
                                </span>
                            </Button>
                        </div>
                    ) : null}
                </div>

                {showContacts ? (
                    <div className="flex flex-1 flex-col overflow-hidden p-2">
                        <div className="relative mb-2">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className={cn("pl-8", contactSearch.trim() && "pr-9")}
                                placeholder={t("inbox.search_contacts") || "Search contacts"}
                                value={contactSearch}
                                onChange={(e) => {
                                    setContactSearch(e.target.value);
                                    loadContacts(e.target.value);
                                }}
                            />
                            {contactSearch.trim() ? (
                                <button
                                    type="button"
                                    className="absolute right-2 top-2.5 rounded-sm text-muted-foreground hover:text-foreground"
                                    aria-label={t("common.clear") || "Clear"}
                                    onClick={() => {
                                        setContactSearch("");
                                        loadContacts("");
                                    }}
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            ) : null}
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
                                        {c.siteManagementName ? (
                                            <span className="block truncate text-xs text-foreground/60">
                                                {formatSiteManagementLabel(c.siteManagementName, t)}
                                            </span>
                                        ) : null}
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
                                className={cn("pl-8", inboxSearch.trim() && "pr-9")}
                                placeholder={t("inbox.search_conversations") || "Search conversations"}
                                value={inboxSearch}
                                onChange={(e) => {
                                    setInboxSearch(e.target.value);
                                    loadInbox(e.target.value);
                                }}
                            />
                            {inboxSearch.trim() ? (
                                <button
                                    type="button"
                                    className="absolute right-2 top-2.5 rounded-sm text-muted-foreground hover:text-foreground"
                                    aria-label={t("common.clear") || "Clear"}
                                    onClick={() => {
                                        setInboxSearch("");
                                        loadInbox("");
                                    }}
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            ) : null}
                        </div>
                        <div className="mb-2 flex gap-1.5">
                            {(
                                [
                                    { key: "all" as const, label: t("inbox.filter_all") || "All" },
                                    {
                                        key: "unread" as const,
                                        label: t("inbox.filter_unread") || "Unread",
                                    },
                                    {
                                        key: "group" as const,
                                        label: t("inbox.filter_groups") || "Groups",
                                    },
                                ] as const
                            ).map((opt) => (
                                <button
                                    key={opt.key}
                                    type="button"
                                    className={cn(
                                        "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                                        inboxFilter === opt.key
                                            ? "border-foreground bg-foreground text-background"
                                            : "border-border bg-transparent text-foreground/80 hover:bg-foreground/10"
                                    )}
                                    onClick={() => setInboxFilter(opt.key)}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                        <div className="flex-1 space-y-2 overflow-y-auto">
                        {groupThreads.length > 0 && (
                            <div className="space-y-1">
                                <p className="px-3 pt-1 text-xs font-semibold text-foreground/50">
                                    {t("inbox.groups") || "Groups"}
                                </p>
                                {groupThreads.map((thread) => (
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
                                            name={thread.group?.name}
                                            profileImage={thread.group?.image}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="truncate text-sm font-medium">
                                                    {thread.group?.name ||
                                                        t("inbox.unknown") ||
                                                        "Unknown"}
                                                </span>
                                                {(thread.unreadCount || 0) > 0 &&
                                                    thread.commonId !== activeCommonId && (
                                                        <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">
                                                            {thread.unreadCount}
                                                        </span>
                                                    )}
                                            </div>
                                            <span className="block truncate text-xs text-foreground/60">
                                                {renderThreadPreview(thread)}
                                            </span>
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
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
                                    {thread.peer?.siteManagementName ? (
                                        <span className="block truncate text-xs text-foreground/60">
                                            {formatSiteManagementLabel(
                                                thread.peer.siteManagementName,
                                                t
                                            )}
                                        </span>
                                    ) : null}
                                    <span className="block truncate text-xs text-foreground/60">
                                        {renderThreadPreview(thread)}
                                    </span>
                                </span>
                            </button>
                        ))}
                            </div>
                        ))}
                        {!hasFilteredConversations && (
                            <p className="p-3 text-sm text-foreground/60">
                                {inboxSearch.trim()
                                    ? t("inbox.no_conversation_results") || "No conversations found"
                                    : inboxFilter === "unread"
                                      ? t("inbox.no_unread") || "No unread conversations"
                                      : inboxFilter === "group"
                                        ? t("inbox.no_groups") || "No groups yet"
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
                {!panelPeer && !activeGroup ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center text-foreground/60">
                        <MessageSquare className="h-10 w-10 opacity-40" />
                        <p>{connectionLabel || t("inbox.select_conversation") || "Select a conversation"}</p>
                    </div>
                ) : (
                    <>
                        <div className="relative flex items-start gap-2 border-b border-border px-3 py-3 sm:px-4">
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
                                    setShowMembersPanel(false);
                                }}
                                aria-label={t("common.back") || "Back"}
                            >
                                <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
                            </Button>
                            {isGroupChat && activeCommonId ? (
                                <button
                                    type="button"
                                    className="mt-0.5 shrink-0 rounded-full"
                                    onClick={() => {
                                        const src = mediaUrl(activeGroup?.image);
                                        if (src) {
                                            setAvatarPreviewUrl(src);
                                            return;
                                        }
                                        setShowGroupInfo(true);
                                        loadGroupMembers(activeCommonId);
                                    }}
                                    aria-label={t("inbox.group_info") || "Group info"}
                                >
                                    <ChatPeerAvatar
                                        name={activeGroup?.name}
                                        profileImage={activeGroup?.image}
                                        className="h-10 w-10 pointer-events-none"
                                    />
                                </button>
                            ) : (
                                <ChatPeerAvatar
                                    name={panelPeer?.name}
                                    profileImage={panelPeer?.profileImage}
                                    className="mt-0.5 h-10 w-10"
                                    onOpen={setAvatarPreviewUrl}
                                />
                            )}
                            <div className="min-w-0 flex-1">
                                {isGroupChat && activeCommonId ? (
                                    <div className="min-w-0">
                                        <button
                                            type="button"
                                            className="block max-w-full truncate text-start text-sm font-medium hover:underline sm:text-base"
                                            onClick={() => {
                                                setShowGroupInfo(true);
                                                loadGroupMembers(activeCommonId);
                                            }}
                                            title={t("inbox.group_info") || "Group info"}
                                        >
                                            {activeGroup?.name || t("inbox.unknown") || "Unknown"}
                                        </button>
                                        <p className="truncate text-xs text-foreground/60">
                                            {t("inbox.group_member_count", {
                                                count:
                                                    activeGroup?.memberCount ??
                                                    groupMembers.length ??
                                                    0,
                                            }) ||
                                                `${activeGroup?.memberCount ?? groupMembers.length ?? 0} members`}
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="truncate text-sm font-medium sm:text-base">
                                            {formatChatDisplayName(
                                                panelPeer!.name,
                                                panelPeer!.userType,
                                                t
                                            )}
                                        </div>
                                        {(panelPeer?.email || panelPeer?.mobile) && (
                                            <p className="truncate text-xs text-foreground/60">
                                                {panelPeer.email || panelPeer.mobile}
                                            </p>
                                        )}
                                    </>
                                )}
                            </div>
                            <div className="flex shrink-0 flex-wrap justify-end gap-1.5 sm:gap-2">
                                {isGroupChat && activeCommonId && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="border-border bg-transparent px-2"
                                        onClick={() => {
                                            setShowGroupInfo(true);
                                            loadGroupMembers(activeCommonId);
                                        }}
                                        title={t("inbox.group_info") || "Group info"}
                                        aria-label={t("inbox.group_info") || "Group info"}
                                    >
                                        <Info className="h-4 w-4" />
                                    </Button>
                                )}
                                {isGroupChat && activeCommonId && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="border-border bg-transparent px-2 text-foreground hover:bg-foreground/10 sm:px-3"
                                        onClick={() => {
                                            setShowMembersPanel(true);
                                            loadGroupMembers(activeCommonId);
                                        }}
                                    >
                                        <Users className="me-1 h-3.5 w-3.5" />
                                        {t("inbox.group_manage") || "Members"}
                                    </Button>
                                )}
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
                                {activeCommonId && isGroupChat && isActiveGroupAdmin && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="border-border bg-transparent px-2"
                                        onClick={openEditGroupModal}
                                        title={t("inbox.group_edit") || "Edit group"}
                                        aria-label={t("inbox.group_edit") || "Edit group"}
                                    >
                                        <Pencil className="h-4 w-4" />
                                    </Button>
                                )}
                                {activeCommonId && isGroupChat && isActiveGroupAdmin && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="border-border bg-transparent px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                        onClick={async () => {
                                            if (!activeCommonId) return;
                                            const confirmed = await Swal.fire({
                                                title:
                                                    t("inbox.group_delete_confirm_title") ||
                                                    "Delete group?",
                                                text:
                                                    t("inbox.group_delete_confirm_text") ||
                                                    "This will delete the group for all members.",
                                                icon: "warning",
                                                showCancelButton: true,
                                                confirmButtonText: t("common.yes") || "Yes",
                                                cancelButtonText: t("common.cancel") || "Cancel",
                                                confirmButtonColor: "hsl(var(--destructive))",
                                                cancelButtonColor: "hsl(var(--muted))",
                                            });
                                            if (!confirmed.isConfirmed) return;
                                            emitChat(chatClient, "chatDeleteGroup", {
                                                commonId: activeCommonId,
                                            });
                                        }}
                                        title={t("inbox.group_delete") || "Delete group"}
                                        aria-label={t("inbox.group_delete") || "Delete group"}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                )}
                                {activeCommonId && isGroupChat && !isActiveGroupAdmin && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="border-border bg-transparent px-2 text-destructive hover:bg-destructive/10 hover:text-destructive sm:px-3"
                                        onClick={async () => {
                                            if (!activeCommonId) return;
                                            const confirmed = await Swal.fire({
                                                title:
                                                    t("inbox.group_leave_confirm_title") ||
                                                    "Leave group?",
                                                text:
                                                    t("inbox.group_leave_confirm_text") ||
                                                    "You will no longer receive messages from this group.",
                                                icon: "warning",
                                                showCancelButton: true,
                                                confirmButtonText: t("common.yes") || "Yes",
                                                cancelButtonText: t("common.cancel") || "Cancel",
                                                confirmButtonColor: "hsl(var(--destructive))",
                                                cancelButtonColor: "hsl(var(--muted))",
                                            });
                                            if (!confirmed.isConfirmed) return;
                                            emitChat(chatClient, "chatLeaveGroup", {
                                                commonId: activeCommonId,
                                            });
                                        }}
                                    >
                                        {t("inbox.group_leave") || "Leave group"}
                                    </Button>
                                )}
                                {activeCommonId && !isGroupChat && (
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
                            {showMembersPanel && isGroupChat && activeCommonId && (
                                <div className="absolute inset-x-0 top-full z-20 max-h-[min(420px,55vh)] overflow-hidden border-b border-border bg-card shadow-lg">
                                    <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
                                        <p className="text-sm font-medium">
                                            {t("inbox.group_members") || "Members"}
                                        </p>
                                        <div className="flex items-center gap-1">
                                            {isActiveGroupAdmin && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={openAddMembersModal}
                                                >
                                                    <Plus className="me-1.5 h-3.5 w-3.5 shrink-0" />
                                                    {t("inbox.group_add_members") || "Add members"}
                                                </Button>
                                            )}
                                            <Button
                                                type="button"
                                                size="icon-md"
                                                variant="ghost"
                                                onClick={() => setShowMembersPanel(false)}
                                                aria-label={t("common.close") || "Close"}
                                            >
                                                <X className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="max-h-64 overflow-y-auto p-1">
                                        {groupMembersLoading ? (
                                            <div className="flex justify-center p-4">
                                                <Loader className="h-5 w-5 animate-spin text-muted-foreground" />
                                            </div>
                                        ) : (
                                            groupMembers.map((member) => {
                                                const isCreator =
                                                    String(activeGroup?.createdBy) ===
                                                    String(member._id);
                                                return (
                                                    <div
                                                        key={member._id}
                                                        className="flex items-center gap-3 rounded-md px-3 py-2"
                                                    >
                                                        <ChatPeerAvatar
                                                            name={member.name}
                                                            profileImage={member.profileImage}
                                                            onOpen={setAvatarPreviewUrl}
                                                        />
                                                        <span className="min-w-0 flex-1 truncate text-sm">
                                                            {formatChatDisplayName(
                                                                member.name,
                                                                member.userType,
                                                                t
                                                            )}
                                                            {isCreator
                                                                ? ` (${t("roles.admin") || "Admin"})`
                                                                : ""}
                                                        </span>
                                                        {isActiveGroupAdmin &&
                                                            !isCreator &&
                                                            String(member._id) !== myId && (
                                                                <Button
                                                                    type="button"
                                                                    size="icon-md"
                                                                    variant="ghost"
                                                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                                    onClick={async () => {
                                                                        if (!activeCommonId)
                                                                            return;
                                                                        const memberName =
                                                                            formatChatDisplayName(
                                                                                member.name,
                                                                                member.userType,
                                                                                t
                                                                            );
                                                                        const confirmed =
                                                                            await Swal.fire({
                                                                                title:
                                                                                    t(
                                                                                        "inbox.group_remove_confirm_title"
                                                                                    ) ||
                                                                                    "Remove member?",
                                                                                text:
                                                                                    t(
                                                                                        "inbox.group_remove_confirm_text",
                                                                                        {
                                                                                            name: memberName,
                                                                                        }
                                                                                    ) ||
                                                                                    `Remove ${memberName} from this group?`,
                                                                                icon: "warning",
                                                                                showCancelButton:
                                                                                    true,
                                                                                confirmButtonText:
                                                                                    t(
                                                                                        "common.yes"
                                                                                    ) || "Yes",
                                                                                cancelButtonText:
                                                                                    t(
                                                                                        "common.cancel"
                                                                                    ) || "Cancel",
                                                                                confirmButtonColor:
                                                                                    "hsl(var(--destructive))",
                                                                                cancelButtonColor:
                                                                                    "hsl(var(--muted))",
                                                                            });
                                                                        if (!confirmed.isConfirmed)
                                                                            return;
                                                                        emitChat(
                                                                            chatClient,
                                                                            "chatRemoveGroupMember",
                                                                            {
                                                                                commonId:
                                                                                    activeCommonId,
                                                                                memberId:
                                                                                    member._id,
                                                                            }
                                                                        );
                                                                    }}
                                                                    aria-label={
                                                                        t(
                                                                            "inbox.group_remove_member"
                                                                        ) || "Remove member"
                                                                    }
                                                                >
                                                                    <UserMinus className="h-4 w-4" />
                                                                </Button>
                                                            )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div
                            ref={messagesScrollRef}
                            className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden bg-background p-3 sm:p-4"
                        >
                            <div className="mt-auto flex w-full min-w-0 flex-col gap-2">
                                {messages
                                    .filter((message) => !message.isDeleted)
                                    .map((message, index, visibleMessages) => {
                                    const mine = String(message.from) === myId;
                                    const memberMatch = groupMembers.find(
                                        (m) => String(m._id) === String(message.from)
                                    );
                                    const senderName =
                                        message.fromName ||
                                        memberMatch?.name ||
                                        "";
                                    const senderImage =
                                        message.fromProfileImage ||
                                        memberMatch?.profileImage ||
                                        null;
                                    const prevMessage = visibleMessages[index - 1];
                                    const nextMessage = visibleMessages[index + 1];
                                    const isFirstFromSender =
                                        !prevMessage ||
                                        String(prevMessage.from) !== String(message.from) ||
                                        Number(prevMessage.messageData?.msgType) ===
                                            MSG_TYPE.SYSTEM;
                                    const isLastFromSender =
                                        !nextMessage ||
                                        String(nextMessage.from) !== String(message.from) ||
                                        Number(nextMessage.messageData?.msgType) ===
                                            MSG_TYPE.SYSTEM;
                                    // Name on first of streak; avatar on last (WhatsApp-style).
                                    const showSenderName =
                                        isGroupChat && !mine && isFirstFromSender && Boolean(senderName);
                                    const showSenderAvatar =
                                        isGroupChat && !mine && isLastFromSender;
                                    const senderLabel = senderName;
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
                                    const replyPath = replyMedia
                                        ? replyMedia.name || replyMedia.media
                                        : "";
                                    const replyMsgType = Number(replyData?.msgType);
                                    const replyIsImage =
                                        !!replyMedia && isImagePath(replyPath, replyMsgType);
                                    const replyIsVideo =
                                        !!replyMedia && isVideoPath(replyPath, replyMsgType);
                                    const replyIsPdf =
                                        !!replyMedia && isPdfPath(replyPath, replyMsgType);
                                    const replyIsDoc =
                                        !!replyMedia && isDocPath(replyPath, replyMsgType);
                                    const replyPreviewText =
                                        Number(replyData?.msgType) === MSG_TYPE.LOCATION
                                            ? t("inbox.location") || "Location"
                                            : replyData?.msg ||
                                              (replyMedia
                                                  ? replyIsImage
                                                      ? t("inbox.photo") || "Photo"
                                                      : replyIsVideo
                                                        ? t("inbox.video") || "Video"
                                                        : replyIsPdf
                                                          ? t("inbox.pdf") || "PDF"
                                                          : replyIsDoc
                                                            ? t("inbox.document") || "Document"
                                                            : t("inbox.media") || "Media"
                                                  : "");
                                    const replyTargetId =
                                        message.replyMsgId ||
                                        (message.replyMsg?._id
                                            ? String(message.replyMsg._id)
                                            : null);
                                    const replyFromId = message.replyMsg?.from
                                        ? String(message.replyMsg.from)
                                        : "";
                                    const replyFromName =
                                        message.replyMsg?.fromName ||
                                        (replyFromId === myId
                                            ? t("inbox.you") || "You"
                                            : groupMembers.find((m) => String(m._id) === replyFromId)
                                                  ?.name ||
                                              messages.find((m) => String(m.from) === replyFromId)
                                                  ?.fromName ||
                                              "");
                                    const isSystemMsg =
                                        Number(message.messageData?.msgType) === MSG_TYPE.SYSTEM;
                                    const systemText = isSystemMsg
                                        ? formatSystemEventText(
                                              message.messageData?.systemEvent,
                                              message.messageData?.msg,
                                              myId,
                                              t
                                          )
                                        : "";
                                    return (
                                        <div key={message._id} className="flex w-full min-w-0 flex-col gap-2">
                                            {showDateLabel && (
                                                <div className="flex justify-center">
                                                    <span className="rounded-full bg-foreground/10 px-3 py-0.5 text-[11px] text-foreground/60">
                                                        {dateLabel}
                                                    </span>
                                                </div>
                                            )}
                                        {isSystemMsg ? (
                                            <div
                                                ref={(node) => {
                                                    messageRefs.current[message._id] = node;
                                                }}
                                                className="flex w-full justify-center scroll-mt-4 py-0.5"
                                            >
                                                <span className="max-w-[90%] rounded-full bg-foreground/10 px-3 py-1 text-center text-[11px] leading-snug text-foreground/60">
                                                    {systemText}
                                                </span>
                                            </div>
                                        ) : (
                                        <div
                                            ref={(node) => {
                                                messageRefs.current[message._id] = node;
                                            }}
                                            className={cn(
                                                "group relative flex w-full min-w-0 scroll-mt-4",
                                                mine ? "justify-end" : "justify-start",
                                                isGroupChat && !mine ? "gap-2" : ""
                                            )}
                                        >
                                            {isGroupChat && !mine ? (
                                                <div className="flex w-7 shrink-0 flex-col justify-end self-end">
                                                    {showSenderAvatar ? (
                                                        <ChatPeerAvatar
                                                            name={senderName || "?"}
                                                            profileImage={senderImage}
                                                            className="h-7 w-7"
                                                            onOpen={setAvatarPreviewUrl}
                                                        />
                                                    ) : (
                                                        <span className="h-7 w-7" aria-hidden />
                                                    )}
                                                </div>
                                            ) : null}
                                            <div
                                                className={cn(
                                                    "relative flex min-w-0 max-w-[85%] flex-col sm:max-w-[75%]",
                                                    mine ? "items-end" : "items-start",
                                                    isGroupChat && !mine && "max-w-[calc(85%-2rem)] sm:max-w-[calc(75%-2rem)]"
                                                )}
                                            >
                                            {showSenderName ? (
                                                <span className="mb-0.5 max-w-full truncate px-0.5 text-[11px] font-semibold text-primary">
                                                    {senderLabel}
                                                </span>
                                            ) : null}
                                            <div
                                                className={cn(
                                                    "relative flex w-fit max-w-full flex-col rounded-xl px-2 py-1 shadow-sm transition-shadow duration-300 sm:px-2.5",
                                                    mine
                                                        ? "rounded-br-sm bg-primary text-white"
                                                        : "rounded-bl-sm border border-border bg-card text-card-foreground",
                                                    highlightedMsgId === message._id &&
                                                        "ring-2 ring-accent ring-offset-2 ring-offset-background"
                                                )}
                                            >
                                                <div
                                                    className={cn(
                                                        "absolute top-1/2 z-10 flex -translate-y-1/2 items-center gap-0.5 rounded-md border border-border bg-card/95 px-1 py-0.5 shadow-md backdrop-blur-sm",
                                                        "opacity-0 pointer-events-none transition-opacity duration-150",
                                                        "group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100",
                                                        // Sit beside the bubble so short texts stay clickable
                                                        mine ? "end-full me-1" : "start-full ms-1"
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
                                                            "mb-1 flex w-full items-center gap-1.5 rounded border-l-2 px-1.5 py-0.5 text-start text-[10px] leading-snug transition-opacity hover:opacity-90",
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
                                                        {(replyIsImage ||
                                                            replyIsVideo ||
                                                            replyIsPdf ||
                                                            replyIsDoc) && (
                                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded bg-black/10 dark:bg-white/10">
                                                                {replyIsVideo ? (
                                                                    <video
                                                                        src={replyMediaUrl}
                                                                        className="h-full w-full object-cover"
                                                                        muted
                                                                    />
                                                                ) : replyIsPdf ? (
                                                                    <IconPdf className="h-8 w-8" />
                                                                ) : replyIsDoc ? (
                                                                    <IconDoc className="h-8 w-8" />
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
                                                        <div className="min-w-0">
                                                            {replyFromName ? (
                                                                <div
                                                                    className={cn(
                                                                        "truncate font-semibold",
                                                                        mine
                                                                            ? "text-white"
                                                                            : "text-primary"
                                                                    )}
                                                                >
                                                                    {replyFromName}
                                                                </div>
                                                            ) : null}
                                                            <div className="truncate opacity-90">
                                                                {replyIsPdf || replyIsDoc
                                                                    ? replyMedia?.name || replyPreviewText
                                                                    : replyPreviewText}
                                                            </div>
                                                        </div>
                                                    </button>
                                                )}
                                                {!!message.messageData?.media?.length && (
                                                    <div className="mb-1.5 flex flex-col gap-2">
                                                        {message.messageData.media.map((item, idx) => {
                                                            const originalUrl = mediaUrl(item.media);
                                                            const thumbUrl =
                                                                mediaUrl(item.thumbnail) ||
                                                                s3PublicUrl(
                                                                    buildS3ThumbnailKey(item.media || "")
                                                                ) ||
                                                                originalUrl;
                                                            const type = Number(
                                                                message.messageData?.msgType
                                                            );
                                                            const name = item.name || "";
                                                            const pathLabel = name || item.media;
                                                            const isVideo = isVideoPath(pathLabel, type);
                                                            const isAudio = isAudioPath(pathLabel, type);
                                                            const isPdf = isPdfPath(pathLabel, type);
                                                            const isDoc = isDocPath(pathLabel, type);
                                                            if (isVideo) {
                                                                return (
                                                                    <video
                                                                        key={`${message._id}-m-${idx}`}
                                                                        src={originalUrl}
                                                                        poster={thumbUrl || undefined}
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
                                                                            src={originalUrl}
                                                                            controls
                                                                            className="min-w-0 flex-1"
                                                                        />
                                                                    </div>
                                                                );
                                                            }
                                                            if (isPdf || isDoc) {
                                                                return (
                                                                    <a
                                                                        key={`${message._id}-m-${idx}`}
                                                                        href={originalUrl}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="flex items-center gap-2 rounded-lg bg-black/10 px-3 py-2 dark:bg-white/10"
                                                                    >
                                                                        {isDoc ? (
                                                                            <IconDoc className="h-8 w-8 shrink-0" />
                                                                        ) : (
                                                                            <IconPdf className="h-8 w-8 shrink-0" />
                                                                        )}
                                                                        <span className="min-w-0 truncate text-xs font-medium">
                                                                            {name || (isDoc ? "Document" : "PDF")}
                                                                        </span>
                                                                    </a>
                                                                );
                                                            }
                                                            return (
                                                                <button
                                                                    key={`${message._id}-m-${idx}`}
                                                                    type="button"
                                                                    className="block overflow-hidden rounded-lg text-start"
                                                                    onClick={() =>
                                                                        setAvatarPreviewUrl(originalUrl)
                                                                    }
                                                                >
                                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                    <img
                                                                        src={thumbUrl}
                                                                        alt={name || "image"}
                                                                        className="max-h-56 w-full object-cover"
                                                                        onError={(e) => {
                                                                            const el = e.target as HTMLImageElement;
                                                                            if (
                                                                                originalUrl &&
                                                                                el.src !== originalUrl
                                                                            ) {
                                                                                el.src = originalUrl;
                                                                            }
                                                                        }}
                                                                    />
                                                                </button>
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
                                                {(!!message.messageData?.msg ||
                                                    !!messageTime ||
                                                    !!message.editAt) && (
                                                    <div className="text-[13px] leading-[1.35]">
                                                        {!!message.messageData?.msg && (
                                                            <span className="whitespace-pre-wrap break-words">
                                                                {message.messageData.msg}
                                                            </span>
                                                        )}
                                                        {(messageTime || message.editAt) && (
                                                            <span
                                                                className={cn(
                                                                    "float-end ms-2 inline-flex items-center gap-1",
                                                                    "pt-1 font-normal",
                                                                    mine
                                                                        ? "text-white/55"
                                                                        : "text-muted-foreground"
                                                                )}
                                                                style={{ fontSize: 10, lineHeight: 1 }}
                                                            >
                                                                {message.editAt && (
                                                                    <span>
                                                                        {t("inbox.edited") || "Edited"}
                                                                    </span>
                                                                )}
                                                                {messageTime && (
                                                                    <span className="whitespace-nowrap tabular-nums">
                                                                        {messageTime}
                                                                    </span>
                                                                )}
                                                            </span>
                                                        )}
                                                        <span className="clear-both block" aria-hidden />
                                                    </div>
                                                )}
                                            </div>
                                            </div>
                                        </div>
                                        )}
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
                                            if (isPdfPath(path, type)) {
                                                return (
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-foreground/5">
                                                        <IconPdf className="h-8 w-8" />
                                                    </div>
                                                );
                                            }
                                            if (isDocPath(path, type)) {
                                                return (
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-foreground/5">
                                                        <IconDoc className="h-8 w-8" />
                                                    </div>
                                                );
                                            }
                                            return null;
                                        })()}
                                        <div className="min-w-0">
                                            <div className="font-medium text-primary">
                                                {String(replyTo.from) === myId
                                                    ? t("inbox.you") || "You"
                                                    : replyTo.fromName ||
                                                      groupMembers.find(
                                                          (m) => String(m._id) === String(replyTo.from)
                                                      )?.name ||
                                                      t("inbox.reply") ||
                                                      "Reply"}
                                            </div>
                                            <div className="truncate text-foreground/60">
                                                {(() => {
                                                    if (
                                                        Number(replyTo.messageData?.msgType) ===
                                                        MSG_TYPE.LOCATION
                                                    ) {
                                                        return t("inbox.location") || "Location";
                                                    }
                                                    if (replyTo.messageData?.msg) {
                                                        return replyTo.messageData.msg;
                                                    }
                                                    const m = replyTo.messageData?.media?.[0];
                                                    if (!m) return "";
                                                    const type = Number(replyTo.messageData?.msgType);
                                                    const path = m.name || m.media;
                                                    if (isImagePath(path, type)) {
                                                        return t("inbox.photo") || "Photo";
                                                    }
                                                    if (isVideoPath(path, type)) {
                                                        return t("inbox.video") || "Video";
                                                    }
                                                    if (isPdfPath(path, type)) {
                                                        return m.name || t("inbox.pdf") || "PDF";
                                                    }
                                                    if (isDocPath(path, type)) {
                                                        return m.name || t("inbox.document") || "Document";
                                                    }
                                                    return t("inbox.media") || "Media";
                                                })()}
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
                                            ) : item.kind === "pdf" ? (
                                                <div className="flex h-full w-full items-center justify-center p-1">
                                                    <IconPdf className="h-10 w-10" />
                                                </div>
                                            ) : item.kind === "doc" ? (
                                                <div className="flex h-full w-full items-center justify-center p-1">
                                                    <IconDoc className="h-10 w-10" />
                                                </div>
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
                                accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm,audio/mp4,.pdf,.doc,.docx"
                                onChange={handlePickFiles}
                            />
                            <div className="flex items-end gap-2">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            type="button"
                                            size="icon-lg"
                                            variant="lightPrimary"
                                            className="shrink-0 rounded-xl"
                                            disabled={uploading || Boolean(editingId)}
                                            aria-label={t("inbox.attach") || "Attach"}
                                        >
                                            {uploading ? (
                                                <Loader className="h-4 w-4 animate-spin" />
                                            ) : (
                                                <Plus className="h-4 w-4" />
                                            )}
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="start" side="top" className="min-w-[180px]">
                                        <DropdownMenuItem
                                            className="gap-2 cursor-pointer"
                                            onSelect={() => openFilePicker("media")}
                                        >
                                            <FileImage className="h-4 w-4" />
                                            {t("inbox.attach_media") || "Photos, Videos & Audio"}
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            className="gap-2 cursor-pointer"
                                            onSelect={() => openFilePicker("pdf")}
                                        >
                                            <FileText className="h-4 w-4" />
                                            {t("inbox.attach_pdf") || "PDF"}
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            className="gap-2 cursor-pointer"
                                            onSelect={() => openFilePicker("document")}
                                        >
                                            <FileText className="h-4 w-4 text-blue-600" />
                                            {t("inbox.attach_document") || "Document"}
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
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
                                    className="min-h-10 max-h-32 flex-1 resize-none overflow-y-auto rounded-xl border-border bg-foreground/5 px-3 py-2.5 text-sm leading-5 placeholder:text-foreground/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-input"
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
            <Dialog
                open={showCreateGroup}
                onOpenChange={(open) => {
                    if (!open) closeCreateGroupModal();
                }}
            >
                <DialogContent className="flex max-h-[85dvh] max-w-md flex-col overflow-hidden">
                    <DialogHeader>
                        <DialogTitle>{t("inbox.group_create") || "Create group"}</DialogTitle>
                    </DialogHeader>
                    <div className="flex min-h-0 flex-1 flex-col gap-3 px-6 py-4 text-sm">
                        <div>
                            <Input
                                placeholder={t("inbox.group_name") || "Group name"}
                                value={groupName}
                                onChange={(e) => {
                                    setGroupName(e.target.value);
                                    const next = e.target.value.trim();
                                    if (next.length >= 3 && next.length <= 100) {
                                        setCreateGroupNameError("");
                                    }
                                }}
                                maxLength={100}
                                className="text-sm"
                            />
                            {createGroupNameError ? (
                                <p className="mt-1.5 text-sm text-destructive">
                                    {createGroupNameError}
                                </p>
                            ) : null}
                        </div>
                        <Textarea
                            placeholder={
                                t("inbox.group_description") || "Description (optional)"
                            }
                            value={groupDescription}
                            onChange={(e) => setGroupDescription(e.target.value)}
                            rows={2}
                            className="min-h-16 resize-none text-sm"
                        />
                        <div>
                            <p className="text-sm font-medium text-foreground/80">
                                {t("inbox.group_select_members") || "Select members"}
                                {selectedGroupMemberIds.size > 0
                                    ? ` (${selectedGroupMemberIds.size})`
                                    : ""}
                            </p>
                            {createGroupMembersError ? (
                                <p className="mt-1.5 text-sm text-destructive">
                                    {createGroupMembersError}
                                </p>
                            ) : null}
                        </div>
                        <div className="relative">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-8 text-sm"
                                placeholder={t("inbox.search_contacts") || "Search contacts"}
                                value={groupEligibleSearch}
                                onChange={(e) => {
                                    setGroupEligibleSearch(e.target.value);
                                    loadGroupEligibleContacts(e.target.value);
                                }}
                            />
                        </div>
                        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-md border border-border p-1">
                            {groupEligibleContactGroups.map((roleGroup) => (
                                <div key={roleGroup.key} className="space-y-1">
                                    <p className="px-3 pt-1 text-xs font-semibold text-foreground/50">
                                        {roleGroup.label}
                                    </p>
                                    {roleGroup.items.map((c) => {
                                        const selected = selectedGroupMemberIds.has(c._id);
                                        return (
                                            <button
                                                key={c._id}
                                                type="button"
                                                className={cn(
                                                    "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-foreground/10",
                                                    selected && "bg-foreground/10"
                                                )}
                                                onClick={() => toggleGroupMemberSelection(c._id)}
                                            >
                                                <ChatPeerAvatar
                                                    name={c.name}
                                                    profileImage={c.profileImage}
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-sm font-medium">
                                                        {formatChatDisplayName(
                                                            c.name,
                                                            c.userType,
                                                            t
                                                        )}
                                                    </span>
                                                    {c.siteManagementName ? (
                                                        <span className="block truncate text-xs text-foreground/60">
                                                            {formatSiteManagementLabel(
                                                                c.siteManagementName,
                                                                t
                                                            )}
                                                        </span>
                                                    ) : null}
                                                    <span className="block truncate text-xs text-foreground/60">
                                                        {c.email || c.mobile || ""}
                                                    </span>
                                                </span>
                                                {selected ? (
                                                    <Check className="h-4 w-4 shrink-0 text-primary" />
                                                ) : null}
                                            </button>
                                        );
                                    })}
                                </div>
                            ))}
                            {!groupEligibleContacts.length && (
                                <p className="p-3 text-sm text-foreground/60">
                                    {t("inbox.no_contacts") || "No contacts"}
                                </p>
                            )}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={closeCreateGroupModal}
                            disabled={creatingGroup}
                        >
                            {t("common.cancel") || "Cancel"}
                        </Button>
                        <Button
                            type="button"
                            disabled={creatingGroup}
                            onClick={submitCreateGroup}
                        >
                            {creatingGroup ? (
                                <Loader className="h-4 w-4 animate-spin" />
                            ) : (
                                t("inbox.group_create") || "Create group"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog
                open={showGroupInfo}
                onOpenChange={(open) => {
                    if (!open) setShowGroupInfo(false);
                }}
            >
                <DialogContent className="max-w-md overflow-hidden">
                    <DialogHeader>
                        <DialogTitle>{t("inbox.group_info") || "Group info"}</DialogTitle>
                    </DialogHeader>
                    <div className="flex flex-col gap-4 px-6 py-4">
                        <div className="flex items-center gap-3">
                            <ChatPeerAvatar
                                name={activeGroup?.name || "G"}
                                profileImage={activeGroup?.image}
                                className="h-14 w-14"
                                onOpen={setAvatarPreviewUrl}
                            />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-base font-semibold">
                                    {activeGroup?.name || t("inbox.unknown") || "Unknown"}
                                </p>
                                <p className="text-xs text-foreground/60">
                                    {t("inbox.group_member_count", {
                                        count:
                                            activeGroup?.memberCount ??
                                            groupMembers.length ??
                                            0,
                                    }) ||
                                        `${activeGroup?.memberCount ?? groupMembers.length ?? 0} members`}
                                </p>
                            </div>
                        </div>
                        <div>
                            <p className="mb-1 text-xs font-medium text-foreground/50">
                                {t("inbox.group_description_label") || "Description"}
                            </p>
                            {activeGroup?.description?.trim() ? (
                                <p className="whitespace-pre-wrap break-words text-sm text-foreground/80">
                                    {activeGroup.description}
                                </p>
                            ) : (
                                <p className="text-sm text-foreground/45">
                                    {t("inbox.group_no_description") || "No description"}
                                </p>
                            )}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setShowGroupInfo(false)}
                        >
                            {t("common.close") || "Close"}
                        </Button>
                        {isActiveGroupAdmin ? (
                            <Button
                                type="button"
                                onClick={() => {
                                    setShowGroupInfo(false);
                                    openEditGroupModal();
                                }}
                            >
                                <Pencil className="me-1.5 h-3.5 w-3.5" />
                                {t("inbox.group_edit") || "Edit group"}
                            </Button>
                        ) : null}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog
                open={showEditGroup}
                onOpenChange={(open) => {
                    if (!open) closeEditGroupModal();
                }}
            >
                <DialogContent className="max-w-md overflow-hidden">
                    <DialogHeader>
                        <DialogTitle>{t("inbox.group_edit") || "Edit group"}</DialogTitle>
                    </DialogHeader>
                    <div className="flex flex-col gap-3 px-6 py-4 text-sm">
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <ChatPeerAvatar
                                    name={activeGroup?.name || editGroupName || "G"}
                                    profileImage={editGroupImageLocal || editGroupImage}
                                    className="h-14 w-14"
                                    onOpen={
                                        editGroupImageLocal || mediaUrl(editGroupImage)
                                            ? setAvatarPreviewUrl
                                            : undefined
                                    }
                                />
                                <button
                                    type="button"
                                    className="absolute -bottom-1 -end-1 inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm hover:bg-foreground/10"
                                    onClick={() => groupImageInputRef.current?.click()}
                                    disabled={savingGroup}
                                    title={t("inbox.group_change_image") || "Change image"}
                                    aria-label={t("inbox.group_change_image") || "Change image"}
                                >
                                    <Camera className="h-3.5 w-3.5" />
                                </button>
                            </div>
                            <div className="min-w-0 flex-1 space-y-1.5">
                                <p className="text-xs text-foreground/60">
                                    {t("inbox.group_image_hint") ||
                                        "Optional group photo (JPG, PNG)."}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-8 px-2"
                                        disabled={savingGroup}
                                        onClick={() => groupImageInputRef.current?.click()}
                                    >
                                        <ImagePlus className="me-1.5 h-3.5 w-3.5" />
                                        {t("inbox.group_change_image") || "Change image"}
                                    </Button>
                                    {(editGroupImage || editGroupImageLocal) && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-8 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                            disabled={savingGroup}
                                            onClick={removeEditGroupImage}
                                        >
                                            {t("inbox.group_remove_image") || "Remove"}
                                        </Button>
                                    )}
                                </div>
                            </div>
                            <input
                                ref={groupImageInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleEditGroupImagePick}
                            />
                        </div>
                        <div>
                            <Input
                                placeholder={t("inbox.group_name") || "Group name"}
                                value={editGroupName}
                                onChange={(e) => {
                                    setEditGroupName(e.target.value);
                                    const next = e.target.value.trim();
                                    if (next.length >= 3 && next.length <= 100) {
                                        setEditGroupNameError("");
                                    }
                                }}
                                maxLength={100}
                                className="text-sm"
                            />
                            {editGroupNameError ? (
                                <p className="mt-1.5 text-sm text-destructive">{editGroupNameError}</p>
                            ) : null}
                        </div>
                        <Textarea
                            placeholder={
                                t("inbox.group_description") || "Description (optional)"
                            }
                            value={editGroupDescription}
                            onChange={(e) => setEditGroupDescription(e.target.value)}
                            rows={3}
                            className="min-h-20 resize-none text-sm"
                        />
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={closeEditGroupModal}
                            disabled={savingGroup}
                        >
                            {t("common.cancel") || "Cancel"}
                        </Button>
                        <Button type="button" disabled={savingGroup} onClick={submitEditGroup}>
                            {savingGroup ? (
                                <Loader className="h-4 w-4 animate-spin" />
                            ) : (
                                t("common.save") || "Save"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog
                open={showAddMembersModal}
                onOpenChange={(open) => {
                    if (!open) closeAddMembersModal();
                }}
            >
                <DialogContent className="flex max-h-[85dvh] max-w-md flex-col overflow-hidden">
                    <DialogHeader>
                        <DialogTitle>
                            {t("inbox.group_add_members") || "Add members"}
                        </DialogTitle>
                    </DialogHeader>
                    <div className="flex min-h-0 flex-1 flex-col gap-3 px-6 py-4 text-sm">
                        <div className="relative">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className={cn(
                                    "pl-8 text-sm",
                                    groupEligibleSearch.trim() && "pr-9"
                                )}
                                placeholder={t("inbox.search_contacts") || "Search contacts"}
                                value={groupEligibleSearch}
                                onChange={(e) => {
                                    setGroupEligibleSearch(e.target.value);
                                    loadGroupEligibleContacts(e.target.value);
                                }}
                            />
                            {groupEligibleSearch.trim() ? (
                                <button
                                    type="button"
                                    className="absolute right-2 top-2.5 rounded-sm text-muted-foreground hover:text-foreground"
                                    aria-label={t("common.clear") || "Clear"}
                                    onClick={() => {
                                        setGroupEligibleSearch("");
                                        loadGroupEligibleContacts("");
                                    }}
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            ) : null}
                        </div>
                        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-md border border-border p-1">
                            {addMemberCandidateGroups.map((roleGroup) => (
                                <div key={roleGroup.key} className="space-y-1">
                                    <p className="px-3 pt-1 text-xs font-semibold text-foreground/50">
                                        {roleGroup.label}
                                    </p>
                                    {roleGroup.items.map((c) => {
                                        const selected = addMemberSelection.has(c._id);
                                        return (
                                            <button
                                                key={c._id}
                                                type="button"
                                                className={cn(
                                                    "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-foreground/10",
                                                    selected && "bg-foreground/10"
                                                )}
                                                onClick={() => toggleAddMemberSelection(c._id)}
                                            >
                                                <ChatPeerAvatar
                                                    name={c.name}
                                                    profileImage={c.profileImage}
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-sm font-medium">
                                                        {formatChatDisplayName(
                                                            c.name,
                                                            c.userType,
                                                            t
                                                        )}
                                                    </span>
                                                    {c.siteManagementName ? (
                                                        <span className="block truncate text-xs text-foreground/60">
                                                            {formatSiteManagementLabel(
                                                                c.siteManagementName,
                                                                t
                                                            )}
                                                        </span>
                                                    ) : null}
                                                    <span className="block truncate text-xs text-foreground/60">
                                                        {c.email || c.mobile || ""}
                                                    </span>
                                                </span>
                                                {selected ? (
                                                    <Check className="h-4 w-4 shrink-0 text-primary" />
                                                ) : null}
                                            </button>
                                        );
                                    })}
                                </div>
                            ))}
                            {!addMemberCandidates.length && (
                                <p className="p-3 text-sm text-foreground/60">
                                    {t("inbox.no_contacts") || "No contacts"}
                                </p>
                            )}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={closeAddMembersModal}
                            disabled={addingGroupMembers}
                        >
                            {t("common.cancel") || "Cancel"}
                        </Button>
                        <Button
                            type="button"
                            disabled={addingGroupMembers || addMemberSelection.size < 1}
                            onClick={submitAddGroupMembers}
                        >
                            {addingGroupMembers ? (
                                <Loader className="h-4 w-4 animate-spin" />
                            ) : (
                                <>
                                    <Plus className="me-1.5 h-4 w-4" />
                                    {t("inbox.group_add_members") || "Add members"}
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog
                open={Boolean(avatarPreviewUrl)}
                onOpenChange={(open) => {
                    if (!open) setAvatarPreviewUrl(null);
                }}
            >
                <DialogContent className="fixed left-1/2 top-1/2 w-[min(92vw,28rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-hidden p-0">
                    <DialogTitle className="sr-only">
                        {t("inbox.photo") || "Photo"}
                    </DialogTitle>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute end-2 top-2 z-50 h-8 w-8 rounded-full border-0 bg-black/55 p-0 text-white shadow-md hover:bg-black/75 hover:text-white"
                        onClick={() => setAvatarPreviewUrl(null)}
                        aria-label={t("common.close") || "Close"}
                        title={t("common.close") || "Close"}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                    {avatarPreviewUrl ? (
                        <div className="flex h-[min(70vh,28rem)] w-full items-center justify-center overflow-hidden bg-foreground/5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={avatarPreviewUrl}
                                alt=""
                                className="h-full w-full object-contain"
                            />
                        </div>
                    ) : null}
                </DialogContent>
            </Dialog>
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
