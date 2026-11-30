"use client";

import { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { DeliveryActivity, DeliveryActivityAction, DeliveryFile } from "@/actions/deliveryTypes";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";
import { personName } from "./deliveryLabels";

const IMAGE_BASE = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || "";

const fileHref = (fileUrl: string) => (fileUrl.startsWith("http") ? fileUrl : `${IMAGE_BASE}/${fileUrl}`);

const isImageName = (name?: string) => /\.(png|jpe?g|webp|gif)$/i.test(name || "");

const isPdfName = (name?: string) => /\.pdf$/i.test(name || "");

type Props = {
    entries: DeliveryActivity[];
    t: (key: string) => string;
    className?: string;
    companyTimezone?: string;
    originalComment?: string;
};

const dotColor = (action: number) => {
    switch (action) {
        case DeliveryActivityAction.CREATED:
        case DeliveryActivityAction.COMPLETED:
            return "border-green-600 bg-green-100 dark:bg-green-700/30";
        case DeliveryActivityAction.ACCEPTED:
        case DeliveryActivityAction.RECEIVED:
        case DeliveryActivityAction.APPROVED:
            return "border-blue-500 bg-blue-100 dark:bg-blue-700/30";
        case DeliveryActivityAction.ASSIGNED:
            return "border-orange-600 bg-orange-100 dark:bg-orange-700/30";
        case DeliveryActivityAction.REMINDED:
            return "border-yellow-500 bg-yellow-100 dark:bg-yellow-700/30";
        default:
            return "border-primary bg-primary/10";
    }
};

const actionLabel = (t: (key: string) => string, action: number) => {
    const labels: Record<number, string> = {
        [DeliveryActivityAction.CREATED]: t("delivery.action_created"),
        [DeliveryActivityAction.ACCEPTED]: t("delivery.action_accepted"),
        [DeliveryActivityAction.REMINDED]: t("delivery.action_reminded"),
        [DeliveryActivityAction.RECEIVED]: t("delivery.action_received"),
        [DeliveryActivityAction.APPROVED]: t("delivery.action_approved"),
        [DeliveryActivityAction.COMPLETED]: t("delivery.action_closed"),
        [DeliveryActivityAction.ASSIGNED]: t("delivery.action_assigned"),
    };
    return labels[action] || t("delivery.activity");
};

const FileTile = ({
    file,
    t,
    onImageClick,
}: {
    file: DeliveryFile;
    t: (key: string) => string;
    onImageClick: (url: string) => void;
}) => {
    const label = file.name || t("delivery.attachment");
    const href = fileHref(file.fileUrl);
    const isImage = isImageName(file.name || file.fileUrl);
    const thumbHref =
        (file.thumbnail ? fileHref(file.thumbnail) : null) ||
        s3PublicUrl(buildS3ThumbnailKey(file.fileUrl)) ||
        href;

    if (isImage) {
        return (
            <button
                type="button"
                title={label}
                onClick={() => onImageClick(href)}
                className="relative block h-16 w-16 overflow-hidden rounded-lg border border-border bg-muted/30"
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={thumbHref}
                    alt={label}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                        if (href && e.currentTarget.src !== href) {
                            e.currentTarget.src = href;
                        }
                    }}
                />
            </button>
        );
    }

    return (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            title={label}
            className="relative block h-16 w-16 overflow-hidden rounded-lg border border-border bg-muted/30"
        >
            {isPdfName(file.name || file.fileUrl) ? (
                <span className="flex h-full items-center justify-center text-[10px] font-medium text-red-600">PDF</span>
            ) : (
                <span className="flex h-full flex-col items-center justify-center gap-1 px-1 text-center text-[10px] text-muted-foreground">
                    <FileText className="h-4 w-4" />
                    <span className="line-clamp-2 break-all">{label}</span>
                </span>
            )}
        </a>
    );
};

export default function DeliveryHistoryTimeline({
    entries,
    t,
    className,
    companyTimezone,
    originalComment,
}: Props) {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const zone = companyTimezone || adminData?.attendanceTimezone || "UTC";
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState("");

    const sorted = useMemo(
        () =>
            [...(entries || [])].sort(
                (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
            ),
        [entries]
    );

    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    if (!sorted.length) {
        return <p className="py-8 text-center text-sm text-muted-foreground">{t("delivery.no_history")}</p>;
    }

    return (
        <>
            <div className={className}>
                {sorted.map((entry, index) => {
                    const actor = personName(entry.actorId);
                    const when = entry.createdAt
                        ? formatDateInTimezone(entry.createdAt, zone, "DD MMM YYYY, hh:mm A")
                        : "";
                    const hideComment =
                        entry.action === DeliveryActivityAction.CREATED &&
                        (entry.comment || "").trim() === (originalComment || "").trim();
                    const isLast = index === sorted.length - 1;

                    return (
                        <div key={`${entry.createdAt || "activity"}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
                            {!isLast && (
                                <span className="absolute start-[7px] top-[20px] bottom-[-6px] w-px bg-border" aria-hidden />
                            )}
                            <div
                                className={`relative z-[1] mt-1.5 size-3.5 shrink-0 rounded-full border-2 ${dotColor(entry.action)}`}
                                aria-hidden
                            />
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-foreground">{actionLabel(t, entry.action)}</p>
                                {entry.comment && !hideComment ? (
                                    <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{entry.comment}</p>
                                ) : null}
                                {(entry.documents || []).length > 0 && (
                                    <div className="mt-2 flex flex-wrap gap-2">
                                        {(entry.documents || []).map((file, fileIndex) => (
                                            <FileTile
                                                key={`${file.fileUrl}-${fileIndex}`}
                                                file={file}
                                                t={t}
                                                onImageClick={handleClickImage}
                                            />
                                        ))}
                                    </div>
                                )}
                                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                    <span className="font-medium text-foreground/80">{actor || "-"}</span>
                                    <span className="text-border" aria-hidden>
                                        |
                                    </span>
                                    <span>{when && when !== "-" ? when : "-"}</span>
                                </p>
                            </div>
                        </div>
                    );
                })}
            </div>

            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )}
        </>
    );
}
