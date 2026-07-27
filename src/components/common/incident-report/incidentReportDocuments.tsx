"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { Download, EyeIcon, Loader2, X } from "lucide-react";
import IconPdf from "@/components/icons/IconPdf";
import SwiperSupportImagePreviewModal from "@/components/common/SwiperImagePreviewModal";
import type { IncidentReportDocument } from "@/actions/incidentReportTypes";

const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

export interface IncidentReportFormDocument {
    name: string;
    path: string;
    _id?: string;
    url?: string;
    fileUrl?: string;
    type?: string;
    file?: File;
}

export const IncidentReportDetailRow = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="flex flex-col gap-1 py-3 border-b border-border/50 last:border-0 sm:flex-row sm:gap-4">
        <p className="text-sm font-medium text-muted-foreground sm:w-[38%] sm:shrink-0">{label}</p>
        <div className="text-sm text-foreground whitespace-pre-wrap break-words sm:flex-1">{children}</div>
    </div>
);

const isFormPdf = (file: IncidentReportFormDocument) => {
    const fileName = file?.name || file?.path || "";
    return file?.type === "application/pdf" || fileName.toLowerCase().endsWith(".pdf");
};

export const IncidentReportFormDocuments = ({
    documents,
    onRemove,
    t,
}: {
    documents: IncidentReportFormDocument[];
    onRemove: (index: number) => void;
    t: (key: string) => string;
}) => {
    const [downloadingIndex, setDownloadingIndex] = useState<number | null>(null);

    const handleDownload = async (file: IncidentReportFormDocument, index: number) => {
        setDownloadingIndex(index);

        try {
            if (file.file instanceof File) {
                const objectUrl = URL.createObjectURL(file.file);
                const link = document.createElement("a");
                link.href = objectUrl;
                link.download = file.name;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(objectUrl);
                return;
            }

            const fileKey = file.url || file.fileUrl;
            const fullUrl = file.path?.startsWith("http")
                ? file.path
                : fileKey
                  ? `${BASE_URL}/${fileKey}`
                  : file.path;

            if (!fullUrl) return;

            const response = await fetch(fullUrl);
            if (!response.ok) {
                throw new Error("Download failed");
            }

            const blob = await response.blob();
            const objectUrl = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = objectUrl;
            link.download = file.name;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(objectUrl);
        } catch {
            const fileKey = file.url || file.fileUrl;
            const fallbackUrl = file.path?.startsWith("http")
                ? file.path
                : fileKey
                  ? `${BASE_URL}/${fileKey}`
                  : file.path;

            if (fallbackUrl) {
                window.open(fallbackUrl, "_blank", "noopener,noreferrer");
            }
        } finally {
            setDownloadingIndex(null);
        }
    };

    if (!documents.length) return null;

    return (
        <div className="flex flex-wrap p-2 gap-3">
            {documents.map((file, idx) => {
                const isDownloading = downloadingIndex === idx;
                // resolve display path: blob URL (new file) or S3 URL (existing)
                const displayPath = file.path?.startsWith("blob:")
                    ? file.path
                    : file.path?.startsWith("http")
                      ? file.path
                      : file.fileUrl || file.url
                        ? `${BASE_URL}/${file.fileUrl || file.url}`
                        : file.path;

                return (
                    <div
                        key={`${file._id || file.name}-${idx}`}
                        className="relative w-24 h-24 border border-input rounded-lg overflow-visible bg-muted"
                    >
                        {/* Close button - outside card, top-right corner */}
                        <button
                            type="button"
                            onClick={() => onRemove(idx)}
                            className="absolute -top-2 -right-2 z-10 bg-red-500 hover:bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center shadow-md transition-colors"
                        >
                            <X className="w-3 h-3" />
                        </button>

                        <div className="w-full h-full rounded-lg overflow-hidden">
                            {isFormPdf(file) ? (
                                <button
                                    type="button"
                                    className="w-full h-full flex items-center justify-center"
                                    onClick={() => handleDownload(file, idx)}
                                >
                                    <IconPdf />
                                </button>
                            ) : (
                                <Image
                                    src={displayPath}
                                    alt={`preview-${idx}`}
                                    className="object-cover"
                                    fill
                                    unoptimized
                                />
                            )}
                        </div>

                        {/* Download button - bottom-left */}
                        <button
                            type="button"
                            onClick={() => handleDownload(file, idx)}
                            disabled={isDownloading}
                            className="absolute bottom-1 left-1 bg-white/90 rounded-full p-1 shadow-sm hover:bg-white transition-colors"
                            title={t("common.download")}
                        >
                            {isDownloading ? (
                                <Loader2 className="w-3 h-3 animate-spin text-primary" />
                            ) : (
                                <Download className="w-3 h-3 text-primary" />
                            )}
                        </button>
                    </div>
                );
            })}
        </div>
    );
};

const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const VIDEO_TYPES = [
    "video/mp4",
    "video/mov",
    "video/avi",
    "video/mkv",
    "video/webm",
    "video/quicktime",
    "video/x-msvideo",
];

const isImagePath = (filePath: string) => /\.(jpg|jpeg|png|gif|webp)$/i.test(filePath);
const isVideoPath = (filePath: string) => /\.(mp4|webm|ogg|mov|avi|mkv)$/i.test(filePath);
const isPdfPath = (filePath: string) => /\.(pdf)$/i.test(filePath);

const normalizeViewDocument = (document: IncidentReportDocument | string) => {
    if (typeof document === "string") {
        return {
            fileUrl: document,
            fileType: isImagePath(document)
                ? "image/jpeg"
                : isVideoPath(document)
                  ? "video/mp4"
                  : isPdfPath(document)
                    ? "application/pdf"
                    : "application/octet-stream",
            name: document.split("/").pop() || document,
        };
    }

    const fileUrl = document.fileUrl || document.path || document.url || "";
    const fileType =
        document.fileType ||
        document.type ||
        (isImagePath(fileUrl)
            ? "image/jpeg"
            : isVideoPath(fileUrl)
              ? "video/mp4"
              : isPdfPath(fileUrl)
                ? "application/pdf"
                : "application/octet-stream");

    return {
        fileUrl,
        fileType,
        name: document.name || fileUrl.split("/").pop() || fileUrl,
    };
};

export const IncidentReportViewAttachments = ({
    documents,
    t,
    inline = false,
}: {
    documents?: IncidentReportDocument[] | string[];
    t: (key: string) => string;
    inline?: boolean;
}) => {
    const [mediaPreviewModal, setMediaPreviewModal] = useState(false);
    const [mediaItems, setMediaItems] = useState<string[]>([]);
    const [initialMediaIndex, setInitialMediaIndex] = useState(0);

    if (!documents || documents.length === 0) {
        return <p className="text-sm text-muted-foreground">{t("incident_report.no_documents")}</p>;
    }

    const normalizedDocuments = documents.map(normalizeViewDocument).filter((doc) => !!doc.fileUrl);

    if (normalizedDocuments.length === 0) {
        return <p className="text-sm text-muted-foreground">{t("incident_report.no_documents")}</p>;
    }

    const mediaDocuments = normalizedDocuments.filter((attachment) => {
        const isImageFile = IMAGE_TYPES.includes(attachment.fileType) || isImagePath(attachment.fileUrl);
        const isVideoFile = VIDEO_TYPES.includes(attachment.fileType) || isVideoPath(attachment.fileUrl);
        return isImageFile || isVideoFile;
    });

    const handleMediaClick = (fileUrl: string) => {
        const mediaUrls = mediaDocuments.map((item) => item.fileUrl);
        const clickedIndex = mediaUrls.indexOf(fileUrl);

        if (clickedIndex === -1) {
            return;
        }

        setMediaItems(mediaUrls);
        setInitialMediaIndex(clickedIndex);
        setMediaPreviewModal(true);
    };

    const handleMediaModalClose = () => {
        setMediaItems([]);
        setInitialMediaIndex(0);
        setMediaPreviewModal(false);
    };

    const handleDownload = (fileUrl: string, fileName: string) => {
        const link = document.createElement("a");
        link.href = `${BASE_URL}/${fileUrl}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.download = fileName;
        link.click();
    };

    return (
        <>
            <div className={inline
                ? "flex flex-row gap-2 overflow-x-auto pb-1"
                : "grid grid-cols-1 xsm:grid-cols-2 md:grid-cols-3 gap-2"
            }>
                {normalizedDocuments.map((attachment, idx) => {
                    const isImageFile = IMAGE_TYPES.includes(attachment.fileType) || isImagePath(attachment.fileUrl);
                    const isVideoFile = VIDEO_TYPES.includes(attachment.fileType) || isVideoPath(attachment.fileUrl);

                    return (
                        <div
                            key={`${attachment.fileUrl}-${idx}`}
                            className={`group relative border border-border p-2 rounded-lg bg-background flex flex-col items-center justify-center gap-2 ${inline ? "flex-shrink-0 w-24 min-h-[96px]" : "min-h-[160px] p-4"}`}
                        >
                            <div
                                className={`relative cursor-pointer overflow-hidden flex items-center justify-center rounded-md w-full ${inline ? "h-[72px]" : "h-[140px]"}`}
                                onClick={() => {
                                    if (isImageFile || isVideoFile) {
                                        handleMediaClick(attachment.fileUrl);
                                    } else {
                                        handleDownload(attachment.fileUrl, attachment.name);
                                    }
                                }}
                            >
                                {isImageFile ? (
                                    <img
                                        src={attachment.fileUrl.startsWith("http") ? attachment.fileUrl : `${BASE_URL}/${attachment.fileUrl}`}
                                        alt={attachment.name}
                                        className="w-full h-full object-cover rounded-md transition-transform duration-300 group-hover:scale-105"
                                    />
                                ) : isVideoFile ? (
                                    <video
                                        className="w-full h-full object-cover rounded-md"
                                    >
                                        <source src={attachment.fileUrl.startsWith("http") ? attachment.fileUrl : `${BASE_URL}/${attachment.fileUrl}`} />
                                    </video>
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center">
                                        <IconPdf className={inline ? "w-8 h-8" : "w-[40%]"} />
                                    </div>
                                )}

                                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition duration-300 flex items-center justify-center rounded-md pointer-events-none z-10">
                                    <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                        <div className="bg-white rounded-full p-2 shadow-lg">
                                            <EyeIcon className="h-5 w-5 text-gray-600" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleDownload(attachment.fileUrl, attachment.name)}
                                className="text-xs text-primary hover:underline truncate max-w-full"
                                title={attachment.name}
                            >
                                {attachment.name}
                            </button>
                        </div>
                    );
                })}
            </div>

            {mediaPreviewModal && (
                <SwiperSupportImagePreviewModal
                    modalOpen={mediaPreviewModal}
                    modelClose={handleMediaModalClose}
                    mediaItems={mediaItems}
                    initialIndex={initialMediaIndex}
                />
            )}
        </>
    );
};
