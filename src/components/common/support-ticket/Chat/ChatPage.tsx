"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { InputIcon } from "@/components/ui/input-icon";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { ArrowLeft, FileImage, FileText, History, Loader, PlusIcon, Send, Smile, X } from "lucide-react";
import Image from "next/image";
import { useMemo, useState, useRef, useEffect, useContext, useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import Swal from "sweetalert2";
import moment from "moment-timezone";
import IconPdf from "@/components/icons/IconPdf";
import IconDoc from "@/components/icons/IconDoc";
import { SocketContext } from "@/context/SocketProvider";
import EmojiPicker from "emoji-picker-react";
import { uploadS3File } from "@/helpers/uploadImageHelper";
import { buildS3ThumbnailKey, mapUploadedDocumentsWithThumbnails, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import permissionProvider from "@/context/PermissionProvider";
import { toast } from "react-toastify";
import SwiperSupportImagePreviewModal from "../../SwiperImagePreviewModal";
import {
    closeTicketApi,
    sendMessage,
    supportChatList,
    ticketDetails,
    TicketDetailsPayload,
} from "@/actions/supportTicketAction";
import { handleApiError } from "@/lib/validation";
import Loading2 from "../../loader2";
import { useTranslation } from "@/i18n/client";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { getTicketAssignedToLabel } from "@/helpers/supportTicketHelper";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import SupportTicketHistoryModal from "@/modals/SupportTicketHistoryModal";

const BASE_PATH = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

/** Matches backend MessageType for support chat */
const MSG_TYPE = {
    TEXT: 1,
    IMAGE: 2,
    VIDEO: 3,
    PDF: 8,
    DOCUMENT: 9,
} as const;

type AttachKind = "media" | "pdf" | "document";

interface SendMessagePayload {
    ticketId: string;
    mediaMessage: string[];
    message: string;
    msgType: number;
}

export enum UserType {
    ADMIN = 1,
    SUB_ADMIN = 2,
    COMPANY = 3,
    COMPANY_ROLE = 4,
    GUARD = 5,
    SITE_MANAGEMENT = 6,
    SITE_SUPERVISOR = 8,
}

interface Message {
    _id: string;
    ticketId: string;
    senderType: number;
    mediaMessage: string[];
    message: string;
    msgType: number;
    createdAt: any;
}

type ChatCompoProps = {
    toggle?: any;
    setToggle?: any;
    backArrowClass?: string;
};
interface FilePreview {
    url: string;
    type: "image" | "pdf" | "video" | "doc";
    file: File;
    preview?: string;
    thumbnail?: string;
    uploadedPath?: string;
}
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB for images
const MAX_VIDEO_SIZE = 30 * 1024 * 1024; // 30MB for videos
const MAX_PDF_SIZE = 30 * 1024 * 1024;
const MAX_DOC_SIZE = 30 * 1024 * 1024;

const PDF_MIME = "application/pdf";
const DOC_MIMES = [
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const MEDIA_MIMES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "video/mp4",
    "video/avi",
    "video/quicktime",
    "video/x-matroska",
];

const isPdfFile = (file: File) =>
    file.type === PDF_MIME || file.name.toLowerCase().endsWith(".pdf");
const isDocFile = (file: File) =>
    DOC_MIMES.includes(file.type) ||
    [".doc", ".docx"].some((ext) => file.name.toLowerCase().endsWith(ext));
const detectPreviewType = (file: File): FilePreview["type"] => {
    if (file.type.startsWith("video/")) return "video";
    if (isPdfFile(file)) return "pdf";
    if (isDocFile(file)) return "doc";
    return "image";
};

const generateVideoThumbnail = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        // Create video and canvas elements
        const video = document.createElement("video");
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        // Handle video metadata load
        video.onloadedmetadata = () => {
            // Set canvas size based on video dimensions
            // Maintain aspect ratio but limit max dimensions
            const maxDimension = 400;
            let width = video.videoWidth;
            let height = video.videoHeight;

            if (width > height) {
                if (width > maxDimension) {
                    height = height * (maxDimension / width);
                    width = maxDimension;
                }
            } else {
                if (height > maxDimension) {
                    width = width * (maxDimension / height);
                    height = maxDimension;
                }
            }
            canvas.width = width;
            canvas.height = height;
            // Seek to 1 second or 25% of duration, whichever is less
            const seekTime = Math.min(1, video.duration * 0.25);
            video.currentTime = seekTime;
        };
        // Handle when frame is ready
        video.onseeked = () => {
            // Draw the video frame
            ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);

            try {
                // Convert to JPEG with quality 0.8
                const thumbnail = canvas.toDataURL("image/jpeg", 0.8);
                URL.revokeObjectURL(video.src);
                resolve(thumbnail);
            } catch (error) {
                reject(new Error("Failed to generate thumbnail"));
            }
        };
        // Handle errors
        video.onerror = () => {
            URL.revokeObjectURL(video.src);
            reject(new Error("Error loading video"));
        };
        // Load the video
        video.src = URL.createObjectURL(file);
        video.load();
    });
};

export default function ChatCompo({ toggle, setToggle, backArrowClass }: ChatCompoProps) {
    const params = useParams() as { lng: string };
    const { lng } = params;
    const { t } = useTranslation(lng, ["validations", "translation"]);
    const route = useRouter();
    const pathname: any = usePathname();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const ticketId: any = searchParams.get("id");
    const [loading, setLoading] = useState(false);
    const queryClient = useQueryClient();
    const [message, setMessage] = useState("");
    const [mediaFiles, setMediaFiles] = useState<string[]>([]);
    const [isVideoLoaded, setIsVideoLoaded] = useState(false);
    const { connected, chatClient } = useContext(SocketContext);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement | null>(null);
    const emojiPickerRef = useRef<HTMLDivElement | null>(null);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState<FilePreview[]>([]);
    const [previewUrls, setPreviewUrls] = useState<string[]>([]);
    const [attachKind, setAttachKind] = useState<AttachKind>("media");
    const fileInputRef = useRef<HTMLInputElement>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone && moment.tz.zone(adminData.attendanceTimezone)
        ? adminData.attendanceTimezone
        : moment.tz.guess();
    const [page, setPage] = useState(1);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const prevScrollHeightRef = useRef<number>(0);
    const scrollAreaRef = useRef<HTMLDivElement>(null);
    const isInitialLoad = useRef(true);
    const [messages, setMessages] = useState<Message[]>([]);
    const { permissions } = permissionProvider();

    const showError = (message: string) => {
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
        toast.error(message);
    };

    const validateFileSize = (file: File): { valid: boolean; message: string } => {
        const sizeInMB = (file.size / (1024 * 1024)).toFixed(2);

        if (file.type.startsWith("video/")) {
            if (file.size > MAX_VIDEO_SIZE) {
                return {
                    valid: false,
                    message: t("file.video_size_exceeded", { size: sizeInMB }),
                };
            }
        } else if (file.type.startsWith("image/")) {
            if (file.size > MAX_IMAGE_SIZE) {
                return {
                    valid: false,
                    message: t("file.image_size_exceeded", { size: sizeInMB }),
                };
            }
        } else if (isPdfFile(file)) {
            if (file.size > MAX_PDF_SIZE) {
                return {
                    valid: false,
                    message: t("file.pdf_size_exceeded", { size: sizeInMB }),
                };
            }
        } else if (isDocFile(file)) {
            if (file.size > MAX_DOC_SIZE) {
                return {
                    valid: false,
                    message: t("file.document_size_exceeded", { size: sizeInMB }),
                };
            }
        }

        return { valid: true, message: "" };
    };

    const isAllowedForAttachKind = (file: File, kind: AttachKind) => {
        if (kind === "pdf") return isPdfFile(file);
        if (kind === "document") return isDocFile(file);
        return MEDIA_MIMES.includes(file.type) || file.type.startsWith("image/") || file.type.startsWith("video/");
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
                fileInputRef.current.accept = ".jpg,.jpeg,.png,.webp,.mp4,.avi,.mov,.mkv";
            }
            fileInputRef.current.value = "";
            fileInputRef.current.click();
        });
    };

    const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        const kind = attachKind;

        if (files.length + selectedFiles.length > 5) {
            showError(t("file.max_files"));
            return;
        }

        const hasInvalidType = files.some((file) => !isAllowedForAttachKind(file, kind));
        if (hasInvalidType) {
            showError(
                kind === "pdf"
                    ? t("file.invalid_pdf_type")
                    : kind === "document"
                      ? t("file.invalid_document_type")
                      : t("file.invalid_media_type")
            );
            return;
        }

        // Validate file sizes
        for (const file of files) {
            const sizeValidation = validateFileSize(file);
            if (!sizeValidation.valid) {
                showError(sizeValidation.message);
                return;
            }
        }

        // Process valid files and upload once on select
        let newFilePreviews: FilePreview[] = [];
        try {
            setLoading(true);

            newFilePreviews = await Promise.all(
                files.map(async (file) => {
                    const filePreview: FilePreview = {
                        url: URL.createObjectURL(file),
                        type: detectPreviewType(file),
                        file: file,
                    };

                    if (file.type.startsWith("image/")) {
                        filePreview.preview = await new Promise((resolve) => {
                            const reader = new FileReader();
                            reader.onload = () => resolve(reader.result as string);
                            reader.readAsDataURL(file);
                        });
                    } else if (file.type.startsWith("video/")) {
                        try {
                            filePreview.thumbnail = await generateVideoThumbnail(file);
                        } catch (error) {
                            filePreview.thumbnail = "/default-video-thumbnail.jpg";
                        }
                    }

                    return filePreview;
                })
            );

            const uploadedFiles = await uploadS3File(files, "support");
            const uploadedList = Array.isArray(uploadedFiles)
                ? uploadedFiles
                : uploadedFiles
                  ? [{ path: String(uploadedFiles) }]
                  : [];
            const uploadedPaths = uploadedList.map((item) => item.path).filter(Boolean);

            if (!uploadedPaths.length || uploadedPaths.length !== newFilePreviews.length) {
                throw new Error(t("translation:common.failed_to_upload"));
            }

            // Thumbnail generation is best-effort — never block a successful S3 upload
            try {
                await mapUploadedDocumentsWithThumbnails(files, uploadedList);
            } catch (thumbError) {
                console.warn("Support ticket thumbnail generation failed:", thumbError);
            }

            const uploadedPreviews = newFilePreviews.map((preview, index) => ({
                ...preview,
                uploadedPath: uploadedPaths[index],
            }));

            setSelectedFiles((prev) => [...prev, ...uploadedPreviews]);
            setMediaFiles((prev) => [...prev, ...uploadedPaths]);
        } catch (error: any) {
            newFilePreviews.forEach((preview) => URL.revokeObjectURL(preview.url));
            showError(error?.message || t("file.processing_error"));
        } finally {
            setLoading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
            if (inputRef.current) {
                inputRef.current.focus();
            }
        }
    };

    const removeFile = (index: number) => {
        setSelectedFiles((prev) => {
            const newFiles = [...prev];
            URL.revokeObjectURL(newFiles[index].url);
            newFiles.splice(index, 1);
            return newFiles;
        });
        setMediaFiles((prev) => prev.filter((_, i) => i !== index));
    };

    useEffect(() => {
        if (inputRef.current) {
            inputRef.current.focus();
        }
    }, []);

    const scrollToBottom = useCallback(() => {
        if (scrollAreaRef.current) {
            const scrollElement = scrollAreaRef.current.querySelector("[data-radix-scroll-area-viewport]");
            if (scrollElement) {
                scrollElement.scrollTop = scrollElement.scrollHeight;
            }
        }
    }, []);

    const onEmojiClick = (emojiData: any) => {
        if (inputRef.current) {
            const input = inputRef.current;
            const start = input.selectionStart || 0;
            const end = input.selectionEnd || 0;
            // Insert emoji at the cursor position
            const newValue = message.slice(0, start) + emojiData.emoji + message.slice(end);
            setMessage(newValue);
            // Update cursor position
            requestAnimationFrame(() => {
                input.focus();
                input.selectionStart = input.selectionEnd = start + emojiData.emoji.length;
            });
        }
        if (inputRef.current) {
            inputRef.current.focus();
        }
    };

    const { data: userData } = useQuery(
        useMemo(() => ["ticketDetails", ticketId], [ticketId]),
        async () => {
            const response = await ticketDetails(ticketId);
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled: !!ticketId,
            refetchOnWindowFocus: false,
        }
    );

    // Join support chat
    useEffect(() => {
        if (connected && chatClient && userData?.ticketId) {
            chatClient.emit("joinSupportChat", { ticketId: userData.ticketId });
        }
    }, [connected, chatClient, userData?.ticketId]);

    // Leave support chat
    useEffect(() => {
        return () => {
            // Cleanup function - runs when component unmounts or dependencies change
            if (connected && chatClient && userData?.ticketId) {
                chatClient.emit("leaveSupportChat", { ticketId: userData.ticketId });
            }
        };
    }, [connected, chatClient, userData?.ticketId]);

    // Add this useEffect to handle incoming messages
    useEffect(() => {
        if (connected && chatClient) {
            const handleNewMessage = (value: any) => {
                const newMessage = value?.ticketObj;
                if (String(newMessage?.ticketId) === String(userData?.ticketId)) {
                    // Add new message to state immediately for instant UI update
                    setMessages((prevMessages) => {
                        const messageExists = prevMessages.some((msg) => msg._id === newMessage._id);
                        if (!messageExists) {
                            const updatedMessages = [...prevMessages, newMessage].sort(
                                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                            );
                            // Scroll to bottom for new messages
                            setTimeout(scrollToBottom, 100);
                            return updatedMessages;
                        }
                        return prevMessages;
                    });
                    setMessage("");
                    setMediaFiles([]);
                    setLoading(false);
                    setSelectedFiles([]);
                    // Also invalidate the query to ensure consistency with server
                    // queryClient.invalidateQueries(["getMessageList", ticketId])
                }
            };
            chatClient.on("supportSendMessage", handleNewMessage);
            return () => {
                chatClient.off("supportSendMessage", handleNewMessage);
            };
        }
    }, [connected, chatClient, userData?.ticketId, ticketId, queryClient]);

    useEffect(() => {
        if (connected && chatClient) {
            const handleTicketClose = (data: any) => {
                if (data.ticketId === ticketId) {
                    queryClient.invalidateQueries(["ticketDetails", ticketId]);
                }
            };
            chatClient.on("closeTicket", handleTicketClose);
            chatClient.on("closeToPending", handleTicketClose);
            return () => {
                chatClient.off("closeTicket", handleTicketClose);
                chatClient.off("closeToPending", handleTicketClose);
            };
        }
    }, [connected, chatClient, ticketId]);

    const handleChangeStatus = async (data: string) => {
        const confirmed = await Swal.fire({
            title: t("ticket.closeConfirmTitle"),
            text: t("ticket.closeConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await closeTicketApi(data);
                    if (response.status === 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("ticket.closeFailed"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("ticket.closeSuccess"), "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("ticket.closeFailed"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            // refetch();
        }
    };

    const queryKeyMsg = useMemo(() => ["getMessageList", ticketId, page], [ticketId, page]);
    const { isLoading } = useQuery(
        queryKeyMsg,
        async () => {
            const response = await supportChatList({
                ticketId: ticketId,
                page: page,
                limit: 50,
            });

            if (response?.status == 2) {
                handleApiError(response);
            }

            // Update hasMore based on response
            if (response?.data?.length < 50) {
                setHasMore(false);
            }
            setMessages((prev: any) => {
                const newMessages = [...prev];
                response?.data?.forEach((message: any) => {
                    if (!newMessages.some((m) => m._id == message._id)) {
                        newMessages.push(message);
                    }
                });
                // Sort by timestamp to ensure correct order
                return newMessages.sort((a, b) => b.createdAt - a.createdAt);
            });

            return response?.data;
        },
        {
            enabled: !!ticketId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
            onSuccess: (data) => {
                if (isInitialLoad.current && page == 1) {
                    scrollToBottom();
                    isInitialLoad.current = false;
                }
                setLoadingMore(false);
            },
            onError: () => {
                setLoadingMore(false);

                setHasMore(false);
            },
        }
    );
    useEffect(() => {
        if (page == 1) {
            scrollToBottom();
        }
    }, [messages, page]);

    useEffect(() => {
        if (scrollAreaRef.current && !isInitialLoad.current) {
            const scrollElement = scrollAreaRef.current.querySelector("[data-radix-scroll-area-viewport]");
            if (scrollElement) {
                const newScrollHeight = scrollElement.scrollHeight;
                const scrollDiff = newScrollHeight - prevScrollHeightRef.current;
                const isScrolledToBottom =
                    scrollElement.scrollTop + scrollElement.clientHeight >= prevScrollHeightRef.current - 20; // 20px threshold

                if (isScrolledToBottom) {
                    scrollToBottom();
                } else {
                    scrollElement.scrollTop += scrollDiff;
                }
                prevScrollHeightRef.current = newScrollHeight;
            }
        } else if (isInitialLoad.current && messages.length > 0) {
            scrollToBottom();
            isInitialLoad.current = false;
        }
    }, [messages, scrollToBottom]);

    // Improved scroll handler with debounce
    const handleScroll = useCallback(() => {
        if (!scrollAreaRef.current || loadingMore || !hasMore || isLoading) return;

        const scrollElement = scrollAreaRef.current.querySelector("[data-radix-scroll-area-viewport]");
        if (!scrollElement) return;

        const { scrollTop, scrollHeight, clientHeight } = scrollElement;

        // Load more when user scrolls to the top (within 200px)
        if (scrollTop < 200) {
            setLoadingMore(true);
            setPage((prev) => prev + 1);
        }
    }, [loadingMore, hasMore, isLoading]);

    useEffect(() => {
        if (scrollAreaRef.current) {
            const scrollElement = scrollAreaRef.current.querySelector("[data-radix-scroll-area-viewport]");
            if (scrollElement) {
                prevScrollHeightRef.current = scrollElement.scrollHeight;
            }
        }
    }, []);

    const { mutateAsync: sendMessageMutation } = useMutation(
        async (payload: SendMessagePayload) => {
            return await sendMessage(payload);
        },
        {
            onSuccess: (res: any) => {
                // queryClient.invalidateQueries(["getMessageList", ticketId]);
                // setMessage("");
                // setMediaFiles([]);
                // scrollToBottom();
            },
            onError: (error: any) => {
                Swal.fire(t("translation:common.error"), error.message || t("translation:leavePolicy.something_went_wrong"), "error");
            },
        }
    );

    // Send Messages
    const handleSendMessage = async () => {
        if (loading) return;
        if (!message.trim() && selectedFiles.length === 0) return;
        if (message.length > 2000) {
            toast.error(t("translation:ticket.msg_too_long"));
            return;
        }
        try {
            setLoading(true);

            // Files are uploaded once on select; reuse stored paths on send.
            const uploadedFileNames = selectedFiles
                .map((fp) => fp.uploadedPath)
                .filter((path): path is string => !!path);

            if (selectedFiles.length > 0 && uploadedFileNames.length !== selectedFiles.length) {
                Swal.fire(t("translation:common.error"), t("translation:common.failed_to_upload"), "error");
                return;
            }

            // Determine message type based on files (MessageType: IMAGE=2, VIDEO=3, PDF=8, DOCUMENT=9)
            let msgType: number = MSG_TYPE.TEXT;
            if (selectedFiles.length > 0) {
                const firstFile = selectedFiles[0];
                msgType =
                    firstFile.type === "video"
                        ? MSG_TYPE.VIDEO
                        : firstFile.type === "pdf"
                          ? MSG_TYPE.PDF
                          : firstFile.type === "doc"
                            ? MSG_TYPE.DOCUMENT
                            : MSG_TYPE.IMAGE;
            }

            const payload: SendMessagePayload = {
                ticketId,
                mediaMessage: uploadedFileNames.length > 0 ? uploadedFileNames : mediaFiles,
                message: message.trim(),
                msgType,
            };

            // sendMessage catches HTTP errors and returns { status: 2 } — check explicitly
            const res: any = await sendMessageMutation(payload);
            if (res?.status === 2) {
                const apiError = res?.error;
                const fieldErrors =
                    apiError?.error && typeof apiError.error === "object" && !Array.isArray(apiError.error)
                        ? Object.values(apiError.error).find((v) => typeof v === "string" && v.trim())
                        : undefined;
                const errorMessage =
                    (typeof apiError?.error === "string" && apiError.error) ||
                    fieldErrors ||
                    apiError?.message ||
                    apiError?.data?.message ||
                    (Array.isArray(apiError?.errors) && apiError.errors[0]?.message) ||
                    res?.message ||
                    t("translation:leavePolicy.something_went_wrong");
                Swal.fire(t("translation:common.error"), String(errorMessage), "error");
                return;
            }

            // Clear composer immediately — do not wait for socket (can leave UI stuck)
            selectedFiles.forEach((file) => URL.revokeObjectURL(file.url));
            setSelectedFiles([]);
            setMediaFiles([]);
            setMessage("");
            setShowEmojiPicker(false);
            // Fallback refresh if socket event is missed
            queryClient.invalidateQueries(["getMessageList", ticketId]);
        } catch (error: any) {
            Swal.fire(
                t("translation:common.error"),
                error.message || t("translation:leavePolicy.something_went_wrong"),
                "error"
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        return () => {
            previewUrls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, []);

    // Add this useEffect to handle outside click for emoji picker
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (showEmojiPicker && emojiPickerRef.current && !emojiPickerRef.current.contains(event.target as Node)) {
                setShowEmojiPicker(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showEmojiPicker]);

    const handleIconClick = (pdf: any) => {
        window.open(pdf, "_blank");
    };
    const handleBack = () => {
        if (toggle === false) {
            setToggle?.(true);
        }
        if (pathname.includes("support")) {
            route.back();
        }
    };

    type MediaItem = string; // or a more specific type if you have more structure

    const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
    const [initialIndex, setInitialIndex] = useState<number>(0);
    const [previewModalOpen, setPreviewModalOpen] = useState<boolean>(false);
    const [historyOpen, setHistoryOpen] = useState(false);

    // Handle media click with proper typing
    const handleMediaClick = (mediaList: MediaItem[], index: number = 0) => {
        setMediaItems(mediaList);
        setInitialIndex(index);
        setPreviewModalOpen(true);
    };

    // Handle modal close
    const handleImageModalClose = () => {
        setMediaItems([]);
        setInitialIndex(0);
        setPreviewModalOpen(false);
    };

    const isImage = (filename: string) =>
        [".jpeg", ".jpg", ".png", ".gif", ".webp"].some((ext) => filename.toLowerCase().endsWith(ext));

    const isVideo = (filename: string) =>
        [".mp4", ".avi", ".mov", ".mkv"].some((ext) => filename.toLowerCase().endsWith(ext));

    const isDocPath = (filename: string) =>
        [".doc", ".docx"].some((ext) => filename.toLowerCase().endsWith(ext));

    const renderFileIcon = (mediaPath: string) =>
        isDocPath(mediaPath) ? <IconDoc className="w-[60%]" /> : <IconPdf className="w-[60%]" />;

    const mediaOriginalUrl = (mediaPath: string) =>
        mediaPath?.startsWith("http") ? mediaPath : `${BASE_PATH}/${mediaPath}`;

    const mediaThumbUrl = (mediaPath: string) =>
        s3PublicUrl(buildS3ThumbnailKey(mediaPath)) || mediaOriginalUrl(mediaPath);

    return (
        <Card>
            {adminData?.userType !== UserType.COMPANY && (
                <SupportTicketHistoryModal
                    open={historyOpen}
                    close={() => setHistoryOpen(false)}
                    ticketId={userData?.ticketId ?? ""}
                    ticketSubject={userData?.subject ?? ""}
                    t={t}
                />
            )}
            {isLoading ? (
                <Loading2 />
            ) : (
                <>
                    <CardHeader className="flex-row justify-between items-center border-b p-2 xl:p-4">
                        <div className="flex gap-3 min-w-0 flex-1">
                            <div className="w-10 h-10 rounded-full overflow-hidden">
                                <Avatar className="w-10 h-10 rounded-[14px] mx-auto mb-5">
                                    {userData?.userData?.profileImage && userData?.userData?.profileImage !== "null" ? (
                                        <Image
                                            src={`${BASE_PATH}/${userData?.userData?.profileImage}`}
                                            alt="Profile"
                                            width={112}
                                            height={112}
                                            className="object-cover rounded-full"
                                        />
                                    ) : (
                                        <AvatarFallback className="bg-primary text-white">
                                            {`${userData?.userData?.name?.charAt(0) ?? ""}`.toUpperCase()}
                                        </AvatarFallback>
                                    )}
                                </Avatar>
                            </div>
                            <div className="flex flex-col min-w-0 flex-1">
                                <TableTruncatedCell
                                    value={userData?.userData?.name}
                                    className="scroll-m-20 text-secondary dark:text-white/80 text-base font-semibold"
                                />
                                <p className="text-primary text-sm">
                                    {t("ticket.subject")} : {userData?.subject ?? "-"}
                                </p>
                                <p className="text-muted-foreground text-sm">
                                    {t("ticket.assigned_to")} :{" "}
                                    {getTicketAssignedToLabel(
                                        userData as TicketDetailsPayload,
                                        [UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData?.userType)
                                            ? t("ticket.assigned_to_admin")
                                            : t("ticket.pending_approval"),
                                        [UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData?.userType)
                                    )}
                                </p>
                                {userData?.assignmentNotes?.trim() && (
                                    <p className="text-muted-foreground text-sm">
                                        {t("ticket.assignment_notes")} : {userData.assignmentNotes}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            {adminData?.userType !== UserType.COMPANY && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setHistoryOpen(true)}
                                    disabled={!userData?.ticketId}
                                >
                                    <History className="me-1 h-4 w-4" />
                                    {t("ticket.history_title")}
                                </Button>
                            )}
                            {userData?.status !== 0 &&
                                (
                                    (
                                        ((userData?.userId !== adminData?.id &&
                                            userData?.userType !== UserType.COMPANY_ROLE &&
                                            !(adminData?.userType === UserType.SITE_MANAGEMENT && userData?.userType === UserType.GUARD)) ||
                                            ([1, 2].includes(adminData?.userType) && userData?.userType === 4)) &&
                                        (([UserType.ADMIN].includes(adminData?.userType) &&
                                            userData?.reviewStatus !== 1) ||
                                            (adminData?.userType === UserType.COMPANY &&
                                                !(
                                                    userData?.reviewStatus === 1 ||
                                                    (userData?.reviewStatus === 2 &&
                                                        (userData?.assignToRoleId ||
                                                            userData?.assignToSiteManagementId ||
                                                            userData?.assignToSiteSupervisorId))
                                                )) ||
                                            (adminData?.userType === UserType.SUB_ADMIN &&
                                                permissions.includes("admin_support_ticket_close")) ||
                                            (adminData?.userType === UserType.COMPANY_ROLE &&
                                                (![UserType.GUARD, UserType.SITE_MANAGEMENT].includes(userData?.userType) ||
                                                    permissions.includes("supervisor_support_ticket_close"))))
                                    ) ||
                                    (adminData?.userType === UserType.SITE_MANAGEMENT &&
                                        userData?.assignToSiteManagementId === adminData?.id) ||
                                    (adminData?.userType === UserType.SITE_SUPERVISOR &&
                                        userData?.assignToSiteSupervisorId === adminData?.id)
                                ) && (
                                    <Button
                                        size="sm"
                                        onClick={() => handleChangeStatus(userData?.ticketId)}
                                        className="justify-content-end"
                                        variant="danger"
                                    >
                                        {t("ticket.close_ticket")}
                                    </Button>
                                )}

                            <Button size={"sm"} onClick={handleBack}>
                                <ArrowLeft className="me-1" /> {t("general_module.back")}
                            </Button>
                        </div>
                    </CardHeader>

                    <CardContent className="p-0 xl:p-0">
                        <ScrollArea
                            className="[&>div>div[style]]:!block"
                            ref={scrollAreaRef}
                            onScroll={handleScroll}
                            type="hover"
                        >
                            <div className="px-4 rounded-lg p-3 xl:p-6 h-[calc(100vh-280px)] xl:h-[calc(100vh-312px)] xxl:h-[calc(100vh-328px)] max-h-full">
                                {loadingMore && hasMore && (
                                    <div className="sticky top-0 flex justify-center p-4">
                                        <Loader className="border-primary" />
                                    </div>
                                )}
                                <ul className="space-y-4">
                                    {messages
                                        ?.sort(
                                            (a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
                                        )
                                        .map((newMessage: any, index: number) => {
                                            const messageDate = moment(newMessage.createdAt).tz(companyTimezone).startOf("day");
                                            const today = moment().tz(companyTimezone).startOf("day");
                                            const yesterday = moment().tz(companyTimezone).subtract(1, "day").startOf("day");

                                            let dateLabel = "";
                                            if (messageDate.isSame(today)) {
                                                dateLabel = t("ticket.today");
                                            } else if (messageDate.isSame(yesterday)) {
                                                dateLabel = t("ticket.yesterday");
                                            } else {
                                                dateLabel = formatDateInTimezone(newMessage.createdAt, companyTimezone, "DD MMM YYYY");
                                            }

                                            const showDateLabel =
                                                index === 0 ||
                                                !moment(messages[index - 1]?.createdAt)
                                                    .tz(companyTimezone)
                                                    .startOf("day")
                                                    .isSame(messageDate);

                                            const msgUserType = newMessage?.userData?.userType;
                                            const viewerUserType = adminData?.userType;
                                            const ticketCreatorType = userData?.userType;
                                            const isAdminFamily = (type?: number) =>
                                                type === UserType.ADMIN || type === UserType.SUB_ADMIN;
                                            const isCompanyFamily = (type?: number) =>
                                                type === UserType.COMPANY || type === UserType.COMPANY_ROLE;
                                            const isLowerLevelTicketCreator = [
                                                UserType.GUARD,
                                                UserType.SITE_MANAGEMENT,
                                                UserType.SITE_SUPERVISOR,
                                            ].includes(Number(ticketCreatorType));
                                            // Company/Admin viewing Guard/Site chats: creator left, assignee/others right.
                                            const viewerIsObserver =
                                                (isCompanyFamily(viewerUserType) || isAdminFamily(viewerUserType)) &&
                                                isLowerLevelTicketCreator;

                                            const isUser = viewerIsObserver
                                                ? Number(msgUserType) !== Number(ticketCreatorType)
                                                : msgUserType === viewerUserType ||
                                                  (isAdminFamily(msgUserType) && isAdminFamily(viewerUserType)) ||
                                                  (isCompanyFamily(msgUserType) && isCompanyFamily(viewerUserType));

                                            return (
                                                <div key={index}>
                                                    {showDateLabel && (
                                                        <div className="text-center text-base font-medium text-primary py-2 relative after:absolute after:top-1/2 after:start-0 after:bg-primary/30 after:h-0.5 after:w-[30%] after:md:w-[40%] after:lg:w-[35%] after:xl:w-[43%] before:absolute before:top-1/2 before:end-0 before:bg-primary/30 before:h-0.5 before:w-[30%] before:md:w-[40%] before:lg:w-[35%] before:xl:w-[43%]">
                                                            {dateLabel}
                                                        </div>
                                                    )}
                                                    <li>
                                                        <div
                                                            className={cn(
                                                                "flex gap-3 items-start",
                                                                isUser
                                                                    ? "flex-row-reverse rtl:flex-row"
                                                                    : "flex-row rtl:flex-row-reverse"
                                                            )}
                                                        >
                                                            {/* Profile Image */}
                                                            <div className="flex-shrink-0">
                                                                <Avatar className="w-8 h-8">
                                                                    {newMessage?.userData?.profileImage &&
                                                                        newMessage?.userData?.profileImage !== "null" ? (
                                                                        <Image
                                                                            src={`${BASE_PATH}/${newMessage?.userData?.profileImage}`}
                                                                            alt="Profile"
                                                                            width={32}
                                                                            height={32}
                                                                            className="object-cover rounded-full"
                                                                        />
                                                                    ) : (
                                                                        <AvatarFallback className="bg-primary text-white text-xs">
                                                                            {`${newMessage?.userData?.name?.charAt(0) ?? "U"
                                                                                }`.toUpperCase()}
                                                                        </AvatarFallback>
                                                                    )}
                                                                </Avatar>
                                                            </div>

                                                            <div
                                                                className={cn(
                                                                    "relative flex-1",
                                                                    isUser ? "text-end rtl:text-start" : "text-start rtl:text-end"
                                                                )}
                                                            >
                                                                {/* ===== MEDIA + TEXT SECTION ===== */}
                                                                {newMessage?.mediaMessage.length > 0 ? (
                                                                    <div
                                                                        className={cn(
                                                                            "inline-flex flex-col p-2 rounded-xl",
                                                                            isUser ? "bg-primary text-white" : "bg-primary text-white"
                                                                        )}
                                                                        style={{ maxWidth: "220px" }}
                                                                    >
                                                                        {/* MULTIPLE MEDIA (more than 1) */}
                                                                        {newMessage?.mediaMessage?.length > 1 ? (
                                                                            <>
                                                                                <div className="grid grid-cols-2 gap-2">
                                                                                    {newMessage?.mediaMessage
                                                                                        .slice(0, 4)
                                                                                        .map((media: any, idx: number) => (
                                                                                            <div
                                                                                                key={idx}
                                                                                                className="relative aspect-square w-full rounded-md overflow-hidden bg-gray-100"
                                                                                            >
                                                                                                {isImage(media) ? (
                                                                                                    // eslint-disable-next-line @next/next/no-img-element
                                                                                                    <img
                                                                                                        onClick={() =>
                                                                                                            handleMediaClick(
                                                                                                                newMessage.mediaMessage,
                                                                                                                idx
                                                                                                            )
                                                                                                        }
                                                                                                        src={mediaThumbUrl(media)}
                                                                                                        alt="media"
                                                                                                        className="h-[180px] w-full object-cover cursor-pointer"
                                                                                                        onError={(e) => {
                                                                                                            const original = mediaOriginalUrl(media);
                                                                                                            if (e.currentTarget.src !== original) {
                                                                                                                e.currentTarget.src = original;
                                                                                                            }
                                                                                                        }}
                                                                                                    />
                                                                                                ) : isVideo(media) ? (
                                                                                                    <video
                                                                                                        onClick={() =>
                                                                                                            handleMediaClick(
                                                                                                                newMessage.mediaMessage,
                                                                                                                idx
                                                                                                            )
                                                                                                        }
                                                                                                        onLoadedData={() =>
                                                                                                            setIsVideoLoaded(true)
                                                                                                        }
                                                                                                        className="object-cover w-full h-full rounded-md cursor-pointer"
                                                                                                        controls
                                                                                                    >
                                                                                                        <source src={`${BASE_PATH}/${media}`} />
                                                                                                    </video>
                                                                                                ) : (
                                                                                                    <div
                                                                                                        className="flex items-center justify-center w-full h-full cursor-pointer"
                                                                                                        // onClick={() => handleMediaClick(newMessage.mediaMessage, idx)}
                                                                                                        onClick={() =>
                                                                                                            handleIconClick(
                                                                                                                `${BASE_PATH}/${media}`
                                                                                                            )
                                                                                                        }
                                                                                                    >
                                                                                                        {renderFileIcon(media)}
                                                                                                    </div>
                                                                                                )}

                                                                                                {/* +More media overlay */}
                                                                                                {idx === 3 &&
                                                                                                    newMessage?.mediaMessage.length > 4 && (
                                                                                                        <div
                                                                                                            className="absolute inset-0 bg-black/60 flex items-center justify-center text-white font-bold text-xl cursor-pointer"
                                                                                                            onClick={() =>
                                                                                                                handleMediaClick(
                                                                                                                    newMessage.mediaMessage,
                                                                                                                    3
                                                                                                                )
                                                                                                            }
                                                                                                        >
                                                                                                            +{newMessage.mediaMessage.length - 4}
                                                                                                        </div>
                                                                                                    )}
                                                                                            </div>
                                                                                        ))}
                                                                                </div>

                                                                                {/* TEXT BELOW MULTIPLE MEDIA */}
                                                                                {newMessage?.message && (
                                                                                    <div className="text-sm mt-2 text-white text-left">
                                                                                        {newMessage.message}
                                                                                    </div>
                                                                                )}
                                                                            </>
                                                                        ) : (
                                                                            /* SINGLE MEDIA + TEXT */
                                                                            <>
                                                                                {(() => {
                                                                                    const media = newMessage.mediaMessage[0];
                                                                                    if (!media) return null;

                                                                                    return (
                                                                                        <div className="w-full max-w-[200px] rounded-md overflow-hidden mb-2 bg-gray-100">
                                                                                            {isImage(media) ? (
                                                                                                // eslint-disable-next-line @next/next/no-img-element
                                                                                                <img
                                                                                                    onClick={() =>
                                                                                                        handleMediaClick(
                                                                                                            newMessage.mediaMessage,
                                                                                                            0
                                                                                                        )
                                                                                                    }
                                                                                                    src={mediaThumbUrl(media)}
                                                                                                    alt="media"
                                                                                                    className="h-[180px] w-full object-cover cursor-pointer"
                                                                                                    onError={(e) => {
                                                                                                        const original = mediaOriginalUrl(media);
                                                                                                        if (e.currentTarget.src !== original) {
                                                                                                            e.currentTarget.src = original;
                                                                                                        }
                                                                                                    }}
                                                                                                />
                                                                                            ) : isVideo(media) ? (
                                                                                                <video
                                                                                                    onClick={() =>
                                                                                                        handleMediaClick(
                                                                                                            newMessage.mediaMessage,
                                                                                                            0
                                                                                                        )
                                                                                                    }
                                                                                                    className="object-cover w-full rounded-md cursor-pointer"
                                                                                                    controls
                                                                                                    style={{ height: "180px", width: "200px" }}
                                                                                                >
                                                                                                    <source src={`${BASE_PATH}/${media}`} />
                                                                                                </video>
                                                                                            ) : (
                                                                                                <div
                                                                                                    className="flex items-center justify-center w-full h-[180px] cursor-pointer"
                                                                                                    onClick={() =>
                                                                                                        handleIconClick(`${BASE_PATH}/${media}`)
                                                                                                    }
                                                                                                >
                                                                                                    {renderFileIcon(media)}
                                                                                                </div>
                                                                                            )}
                                                                                        </div>
                                                                                    );
                                                                                })()}

                                                                                {/* TEXT BELOW SINGLE MEDIA */}
                                                                                {newMessage?.message && (
                                                                                    <div className="mt-1 px-1 py-1 text-sm text-white text-left whitespace-pre-wrap break-words">
                                                                                        {newMessage.message}
                                                                                    </div>
                                                                                )}
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    /* ===== ONLY TEXT (NO MEDIA) ===== */
                                                                    newMessage?.message && (
                                                                        <div
                                                                            className={cn(
                                                                                "inline-block px-4 py-2 rounded-lg max-w-[60%] whitespace-pre-wrap break-words",
                                                                                isUser ? "bg-primary text-white" : "bg-primary text-white"
                                                                            )}
                                                                        >
                                                                            {newMessage.message}
                                                                        </div>
                                                                    )
                                                                )}

                                                                {/* ===== SHOW TIME BELOW ALL ===== */}
                                                                <div className="text-sm text-gray-500 mt-1">
                                                                    {formatDateInTimezone(newMessage?.createdAt, companyTimezone, "hh:mm A")}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </li>
                                                </div>
                                            );
                                        })}
                                </ul>
                                <div ref={messagesEndRef} />
                            </div>
                        </ScrollArea>
                    </CardContent>

                    {!(
                        adminData?.userType === UserType.SITE_MANAGEMENT &&
                        userData?.userType === UserType.GUARD &&
                        userData?.assignToSiteManagementId !== adminData?.id
                    ) && (
                        <>
                            {userData?.status === 0 ? (
                                <div className="p-4 text-center border-t bg-muted/10">
                                    <p className="text-base font-medium text-secondary-foreground">
                                        {t("ticket.ticket_has_closed")}
                                    </p>
                                </div>
                            ) : (adminData?.userType === UserType.COMPANY && (userData?.reviewStatus === 1 || (userData?.reviewStatus === 2 && (userData?.assignToRoleId || userData?.assignToSiteManagementId || userData?.assignToSiteSupervisorId)))) ? (
                                <div className="p-4 text-center border-t bg-muted/10">
                                    <p className="text-base font-medium text-secondary-foreground">
                                        {t("ticket.ticket_has_approved_view_only")}
                                    </p>
                                </div>
                            ) : (adminData?.userType === UserType.ADMIN && userData?.reviewStatus === 1) ? (
                                <div className="p-4 text-center border-t bg-muted/10">
                                    <p className="text-base font-medium text-secondary-foreground">
                                        {t("ticket.admin_assigned_view_only")}
                                    </p>
                                </div>
                            ) : (
                                <>
                                    {([UserType.COMPANY, UserType.ADMIN, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                                        ([UserType.SUB_ADMIN].includes(adminData.userType) &&
                                            permissions.includes("admin_support_ticket_send_message")) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            (![UserType.GUARD, UserType.SITE_MANAGEMENT].includes(userData?.userType) ||
                                                permissions.includes("supervisor_support_ticket_send_message")))) && (
                                            <CardFooter className="p-2 xl:p-4 gap-2 border-t relative">
                                                {selectedFiles.length > 0 && (
                                                    <div className="absolute bottom-full left-0 w-full pb-2 sm:pb-3 pt-3 sm:pt-5 px-3 bg-background text-white">
                                                        <div className="grid grid-cols-5 xxl:grid-cols-6 gap-2 p-2 bg-muted/20 rounded-lg">
                                                            {selectedFiles.map((file, index) => (
                                                                <div
                                                                    key={index}
                                                                    className="relative file-preview p-1 bg-card border border-border rounded-md aspect-[8/5] select-none"
                                                                >
                                                                    {file.type === "image" ? (
                                                                        // eslint-disable-next-line @next/next/no-img-element
                                                                        <img
                                                                            src={file.preview || file.url}
                                                                            alt={`Preview ${index + 1}`}
                                                                            className="w-full h-full object-contain object-center"
                                                                        />
                                                                    ) : file.type === "video" ? (
                                                                        <div className="relative w-full h-full bg-black rounded-lg overflow-hidden">
                                                                            {file.thumbnail ? (
                                                                                // eslint-disable-next-line @next/next/no-img-element
                                                                                <img
                                                                                    src={file.thumbnail}
                                                                                    alt={`Video thumbnail ${index + 1}`}
                                                                                    className="w-full h-full object-contain object-center"
                                                                                />
                                                                            ) : (
                                                                                <div className="w-full h-full flex items-center justify-center bg-gray-800">
                                                                                    <span className="text-white text-xs">{t("common.loading")}</span>
                                                                                </div>
                                                                            )}
                                                                            {/* Video play icon overlay */}
                                                                            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                                                                                <div className="w-8 h-8 rounded-full bg-white/30 flex items-center justify-center">
                                                                                    <div className="w-0 h-0 border-t-[6px] border-t-transparent border-l-[10px] border-l-white border-b-[6px] border-b-transparent ml-1" />
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    ) : file.type === "doc" ? (
                                                                        <div className="w-full h-full flex items-center justify-center bg-gray-100 rounded-lg p-1">
                                                                            <IconDoc className="w-full h-full" />
                                                                        </div>
                                                                    ) : (
                                                                        <div className="w-full h-full flex items-center justify-center bg-gray-100 rounded-lg">
                                                                            <IconPdf className="w-full h-full" />
                                                                        </div>
                                                                    )}
                                                                    {!loading && (
                                                                        <Button
                                                                            size={"icon-xl"}
                                                                            variant={"danger"}
                                                                            className="absolute -top-2 -end-2 h-6 w-6"
                                                                            onClick={() => removeFile(index)}
                                                                        >
                                                                            <X className="h-4 w-4" />
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                                <input
                                                    type="file"
                                                    ref={fileInputRef}
                                                    className="hidden"
                                                    multiple
                                                    accept=".jpg,.jpeg,.png,.webp,.mp4,.avi,.mov,.mkv,.pdf,.doc,.docx"
                                                    onChange={handleFileSelect}
                                                />
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button
                                                            size={"icon-lg"}
                                                            className="min-w-10"
                                                            variant={"lightPrimary"}
                                                            disabled={loading}
                                                        >
                                                            <PlusIcon />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="start" side="top" className="min-w-[180px]">
                                                        <DropdownMenuItem
                                                            className="gap-2 cursor-pointer"
                                                            onSelect={() => openFilePicker("media")}
                                                        >
                                                            <FileImage className="h-4 w-4" />
                                                            {t("ticket.attach_media")}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            className="gap-2 cursor-pointer"
                                                            onSelect={() => openFilePicker("pdf")}
                                                        >
                                                            <FileText className="h-4 w-4" />
                                                            {t("ticket.attach_pdf")}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            className="gap-2 cursor-pointer"
                                                            onSelect={() => openFilePicker("document")}
                                                        >
                                                            <FileText className="h-4 w-4 text-blue-600" />
                                                            {t("ticket.attach_document")}
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>

                                                <div className="w-full flex flex-col gap-2">
                                                    {/* selected file preview */}
                                                    <Textarea
                                                        placeholder={t("ticket.type_msg_here")}
                                                        value={message}
                                                        onChange={(e) => setMessage(e.target.value)}
                                                        ref={inputRef}
                                                        rows={1}
                                                        disabled={loading}
                                                        className="w-full min-h-[40px] max-h-32 py-2 px-3 text-sm rounded-md border border-input bg-transparent outline-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-input resize-none overflow-y-auto"
                                                        onKeyDown={(e) => {
                                                            if (e.key === "Enter" && !e.shiftKey) {
                                                                e.preventDefault();
                                                                if (loading) return;
                                                                if (message.length > 2000) {
                                                                    toast.error(t("ticket.msg_too_long"));
                                                                    return;
                                                                }
                                                                handleSendMessage();
                                                            }
                                                        }}
                                                    />
                                                </div>

                                                <div className="flex gap-2">
                                                    <div className="relative">
                                                        <Button
                                                            size={"icon-lg"}
                                                            variant={"lightPrimary"}
                                                            disabled={loading}
                                                            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                                                        >
                                                            <Smile />
                                                        </Button>
                                                        {showEmojiPicker && (
                                                            <div
                                                                ref={emojiPickerRef}
                                                                className="absolute bottom-full end-0 mb-2"
                                                                style={{ zIndex: 1000 }}
                                                            >
                                                                <EmojiPicker
                                                                    onEmojiClick={onEmojiClick}
                                                                    autoFocusSearch={false}
                                                                    width={300}
                                                                    height={400}
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                    {/* Send Messages */}

                                                    <Button
                                                        size="icon-lg"
                                                        variant="lightPrimary"
                                                        onClick={handleSendMessage}
                                                        disabled={loading}
                                                    >
                                                        {loading ? <Loader className="w-4 h-4 animate-spin" /> : <Send />}
                                                    </Button>
                                                </div>
                                            </CardFooter>
                                        )}
                                </>
                            )}
                        </>
                    )}

                    <SwiperSupportImagePreviewModal
                        modalOpen={previewModalOpen}
                        modelClose={handleImageModalClose}
                        mediaItems={mediaItems}
                        initialIndex={initialIndex}
                    />
                </>
            )}
        </Card>
    );
}
