"use client";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Badge } from "@/components/ui/badge";
import { useRouter, useSearchParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import Error404Container from "@/components/Other/Error/Error404";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, History } from "lucide-react";
import SwiperSupportImagePreviewModal from "../SwiperImagePreviewModal";
import Loading2 from "../loader2";
import { complainDetails } from "@/actions/complainAction";
import type { ComplainPayload } from "@/actions/complainTypes";
import ComplainReplayModal from "@/modals/ComplainReplayModal";
import ApproveComplainModal from "@/modals/ApproveComplainModal";
import ComplainHistoryModal from "@/modals/ComplainHistoryModal";
import IconPdf from "@/components/icons/IconPdf";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import permissionProvider from "@/context/PermissionProvider";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import {
    canShowComplainApproveButton,
    canShowComplainReplyButton,
    getComplainApproveModalMode,
    getComplainPriorityLabelKey,
    getComplainPriorityVariant,
    getComplainReviewStatusLabelKey,
    getComplainReviewStatusVariant,
    getComplainStatusLabelKey,
    getComplainStatusVariant,
} from "@/helpers/complainHelper";
import {
    ComplainReviewStatus,
    ComplainType,
    isSiteSideComplainType,
} from "@/actions/complainTypes";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

// Add these helper functions after the BASE_URL declaration
const isImage = (filePath: string) => /\.(jpg|jpeg|png|gif|webp)$/i.test(filePath);
const isVideo = (filePath: string) => /\.(mp4|webm|ogg)$/i.test(filePath);
const isPdf = (filePath: string) => /\.(pdf)$/i.test(filePath);

const ComplainDetails = ({ t }: { t: TranslationFunction }) => {
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { navigateTo } = useAppNavigation();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const complainId: any = searchParams.get("id");
    const [showError404, setShowError404] = useState(false);
    const [mediaPreviewModal, setMediaPreviewModal] = useState(false);
    const [mediaItems, setMediaItems] = useState<string[]>([]);
    const [initialMediaIndex, setInitialMediaIndex] = useState(0);
    const [openReplyModal, setOpenReplyModal] = useState(false);
    const [editReplyData, setEditReplyData] = useState<ComplainPayload | null>(null);
    const [openApproveModal, setOpenApproveModal] = useState(false);
    const [openHistoryModal, setOpenHistoryModal] = useState(false);
    const { permissions } = permissionProvider();

    useEffect(() => {
        if (!complainId) {
            router.push("/complain");
        }
    }, [complainId, router]);

    // Get complain details
    const {
        data: complainData,
        isFetching: complainFetching,
        refetch,
    } = useQuery(
        useMemo(() => ["get-complain-details", complainId], [complainId]),
        async () => {
            const response = await complainDetails(complainId);
            console.log(response, "response");

            if (response?.status == 2) {
                handleApiError(response);
            }
            if (response?.errorCode == 400 || response?.errorCode == 404 || response?.errorCode == 500) {
                setShowError404(true);
            }

            return response?.data;
        },
        {
            enabled: !!complainId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleMediaClick = (mediaArray: any[], clickedIndex: number) => {
        const mediaUrls = mediaArray.map((item) => item.fileUrl);
        setMediaItems(mediaUrls);
        setInitialMediaIndex(clickedIndex);
        setMediaPreviewModal(true);
    };

    const handleMediaModalClose = () => {
        setMediaItems([]);
        setInitialMediaIndex(0);
        setMediaPreviewModal(false);
    };

    const handleEditReplyData = (data: ComplainPayload) => {
        setEditReplyData(data);
        setOpenReplyModal(true);
    };

    const handleReplayModalClose = () => {
        setOpenReplyModal(false);
        setEditReplyData(null);
    };

    if (showError404 || (!complainId && !complainFetching)) {
        return <Error404Container />;
    }

    const reviewStatus = complainData?.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;

    const showReply = canShowComplainReplyButton(complainData, adminData.userType, permissions);
    const showApprove = canShowComplainApproveButton(complainData, adminData.userType);
    const approveModalMode = getComplainApproveModalMode(complainData);
    const showHistory =
        [UserType.COMPANY, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
            permissions.includes("complaint_view_details"));

    const complainListPath =
        adminData.userType === UserType.SITE_MANAGEMENT
            ? isSiteSideComplainType(complainData?.complainType)
                ? "complain/site"
                : "complain/guard"
            : complainData?.complainType === ComplainType.GUARD
              ? "complain/guard"
              : complainData?.complainType === ComplainType.SITE_SUPERVISOR
                ? "complain/site-supervisor"
                : "complain/site-management";

    const companyTimezone = adminData?.attendanceTimezone;

    const creatorLabel =
        complainData?.user?.userType === UserType.GUARD || complainData?.complainType === ComplainType.GUARD
            ? t("guard_module.guard_name")
            : complainData?.user?.userType === UserType.SITE_SUPERVISOR
                ? (t("site.site_supervisor") || "Site Supervisor")
                : (t("site.site_management") || "Site Management");

    return complainFetching ? (
        <Loading2 />
    ) : (
        <>
            <div className="flex flex-col gap-6">
                {/* Header section */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-card p-4 rounded-xl border border-border shadow-sm min-w-0 overflow-hidden">
                    <div className="min-w-0 flex-1 overflow-hidden">
                        <h1 className="text-xl font-semibold tracking-tight truncate">
                            {complainData?.subject || t("complain.complain_details")}
                        </h1>
                        <p className="text-sm text-muted-foreground mt-0.5 flex min-w-0 items-baseline gap-1.5 overflow-hidden">
                            <span className="shrink-0 whitespace-nowrap">{creatorLabel}:</span>
                            <TableTruncatedCell
                                value={complainData?.user?.name}
                                className="font-medium text-foreground min-w-0 flex-1 w-auto max-w-full"
                            />
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                        {showApprove && (
                            <Button
                                size="sm"
                                variant="lightSuccess"
                                onClick={() => setOpenApproveModal(true)}
                            >
                                {approveModalMode === "reassign"
                                    ? t("complain.reassign_complaint")
                                    : t("complain.approve_complaint")}
                            </Button>
                        )}
                        {showHistory && (
                            <Button
                                size="sm"
                                variant="lightSecondary"
                                onClick={() => setOpenHistoryModal(true)}
                            >
                                <History className="w-4 h-4 mr-1.5" />
                                {t("complain.history_title")}
                            </Button>
                        )}
                        {showReply && (
                            <Button size="sm" variant="lightPrimary" onClick={() => handleEditReplyData(complainData)}>
                                {t("complain.reply")}
                            </Button>
                        )}
                        <Button
                            className="ps-2"
                            size="sm"
                            onClick={() => navigateTo(complainListPath)}
                        >
                            <ArrowLeft className="me-1" /> {t("general_module.back")}
                        </Button>
                    </div>
                </div>

                {/* Main Content & Sidebar Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left: Main Details */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Description Card */}
                        <Card className="border border-border shadow-sm rounded-xl">
                            <CardContent className="pt-6">
                                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                                    {t("shifting.description")}
                                </h2>
                                <div className="bg-muted/30 p-5 rounded-lg border border-border/50 text-foreground leading-relaxed whitespace-pre-wrap">
                                    {complainData?.description || "-"}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Reply Card */}
                        {complainData?.reply && complainData.reply !== "-" && (
                            <Card className="border border-border shadow-sm rounded-xl">
                                <CardContent className="pt-6">
                                    <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                                        {t("complain.reply")}
                                    </h2>
                                    <div className="bg-muted/30 p-5 rounded-lg border border-border/50 text-foreground leading-relaxed whitespace-pre-wrap">
                                        {complainData.reply}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Attachments Section */}
                        {complainData?.documents?.length > 0 && (
                            <Card className="border border-border shadow-sm rounded-xl">
                                <CardContent className="pt-6">
                                    <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
                                        {t("complain.document")}
                                    </h2>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                        {complainData.documents.map((attachment: any, idx: number) => {
                                            const imageTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
                                            const videoTypes = ["video/mp4", "video/mov", "video/avi", "video/mkv", "video/webm", "video/quicktime", "video/x-msvideo"];
                                            const isImageFile = imageTypes.includes(attachment.fileType);
                                            const isVideoFile = videoTypes.includes(attachment.fileType);
                                            const originalSrc = `${BASE_URL}/${attachment.fileUrl}`;
                                            const thumbSrc =
                                                (attachment.thumbnail
                                                    ? `${BASE_URL}/${attachment.thumbnail}`
                                                    : null) ||
                                                s3PublicUrl(buildS3ThumbnailKey(attachment.fileUrl)) ||
                                                originalSrc;

                                            return (
                                                <div
                                                    key={idx}
                                                    className="group relative border border-border/80 rounded-lg overflow-hidden bg-background aspect-square flex items-center justify-center cursor-pointer hover:border-primary/40 transition-all duration-200 shadow-sm"
                                                    onClick={() => handleMediaClick(complainData.documents, idx)}
                                                >
                                                    {isImageFile ? (
                                                        // eslint-disable-next-line @next/next/no-img-element
                                                        <img
                                                            src={thumbSrc}
                                                            alt="attachment"
                                                            className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                                                            onError={(e) => {
                                                                if (e.currentTarget.src !== originalSrc) {
                                                                    e.currentTarget.src = originalSrc;
                                                                }
                                                            }}
                                                        />
                                                    ) : isVideoFile ? (
                                                        // eslint-disable-next-line @next/next/no-img-element
                                                        <img
                                                            src={thumbSrc}
                                                            alt="video-thumbnail"
                                                            className="absolute inset-0 h-full w-full object-cover"
                                                            onError={(e) => {
                                                                e.currentTarget.style.display = "none";
                                                            }}
                                                        />
                                                    ) : (
                                                        <div className="flex flex-col items-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
                                                            <IconPdf className="w-12 h-12" />
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Reply Attachments Section */}
                        {complainData?.replyDocuments?.length > 0 && (
                            <Card className="border border-border shadow-sm rounded-xl">
                                <CardContent className="pt-6">
                                    <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
                                        {t("complain.reply_document")}
                                    </h2>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                        {complainData.replyDocuments.map((attachment: any, idx: number) => {
                                            const imageTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
                                            const videoTypes = ["video/mp4", "video/mov", "video/avi", "video/mkv", "video/webm", "video/quicktime", "video/x-msvideo"];
                                            const isImageFile = imageTypes.includes(attachment.fileType);
                                            const isVideoFile = videoTypes.includes(attachment.fileType);
                                            const originalSrc = `${BASE_URL}/${attachment.fileUrl}`;
                                            const thumbSrc =
                                                (attachment.thumbnail
                                                    ? `${BASE_URL}/${attachment.thumbnail}`
                                                    : null) ||
                                                s3PublicUrl(buildS3ThumbnailKey(attachment.fileUrl)) ||
                                                originalSrc;

                                            return (
                                                <div
                                                    key={idx}
                                                    className="group relative border border-border/80 rounded-lg overflow-hidden bg-background aspect-square flex items-center justify-center cursor-pointer hover:border-primary/40 transition-all duration-200 shadow-sm"
                                                    onClick={() => handleMediaClick(complainData.replyDocuments, idx)}
                                                >
                                                    {isImageFile ? (
                                                        // eslint-disable-next-line @next/next/no-img-element
                                                        <img
                                                            src={thumbSrc}
                                                            alt="reply-attachment"
                                                            className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                                                            onError={(e) => {
                                                                if (e.currentTarget.src !== originalSrc) {
                                                                    e.currentTarget.src = originalSrc;
                                                                }
                                                            }}
                                                        />
                                                    ) : isVideoFile ? (
                                                        // eslint-disable-next-line @next/next/no-img-element
                                                        <img
                                                            src={thumbSrc}
                                                            alt="reply-video-thumbnail"
                                                            className="absolute inset-0 h-full w-full object-cover"
                                                            onError={(e) => {
                                                                e.currentTarget.style.display = "none";
                                                            }}
                                                        />
                                                    ) : (
                                                        <div className="flex flex-col items-center gap-2 text-muted-foreground group-hover:text-primary transition-colors">
                                                            <IconPdf className="w-12 h-12" />
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </div>

                    {/* Right: Sidebar Metadata */}
                    <div className="space-y-6">
                        <Card className="border border-border shadow-sm rounded-xl">
                            <CardContent className="pt-6 space-y-4">
                                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground border-b pb-2 mb-3">
                                    {t("complain.complain_details") || "Details"}
                                </h2>
                                
                                <div className="space-y-3.5 text-sm">
                                    <div className="flex justify-between items-center py-1 border-b border-border/30 gap-2 min-w-0">
                                        <span className="text-muted-foreground shrink-0">{creatorLabel}</span>
                                        <TableTruncatedCell
                                            value={complainData?.user?.name}
                                            className="font-medium text-foreground text-end min-w-0 flex-1 w-auto max-w-[60%]"
                                        />
                                    </div>

                                    <div className="flex justify-between items-center py-1 border-b border-border/30">
                                        <span className="text-muted-foreground">{t("complain.assigned_to")}</span>
                                        <span className="font-medium text-foreground">{complainData?.assignedTo ?? "-"}</span>
                                    </div>

                                    {complainData?.assignmentNotes?.trim() && (
                                        <div className="py-1 border-b border-border/30">
                                            <span className="text-muted-foreground block mb-1.5">
                                                {t("complain.assignment_notes")}
                                            </span>
                                            <p className="text-sm text-foreground whitespace-pre-wrap bg-muted/30 p-3 rounded-md border border-border/50">
                                                {complainData.assignmentNotes.trim()}
                                            </p>
                                        </div>
                                    )}

                                    <div className="flex justify-between items-center py-1 border-b border-border/30">
                                        <span className="text-muted-foreground">{t("complain.priority") || "Priority"}</span>
                                        <Badge variant={getComplainPriorityVariant(complainData?.priority)}>
                                            {t(getComplainPriorityLabelKey(complainData?.priority))}
                                        </Badge>
                                    </div>

                                    <div className="flex justify-between items-center py-1 border-b border-border/30">
                                        <span className="text-muted-foreground">{t("complain.review_status")}</span>
                                        <Badge variant={getComplainReviewStatusVariant(reviewStatus)}>
                                            {t(getComplainReviewStatusLabelKey(reviewStatus))}
                                        </Badge>
                                    </div>

                                    <div className="flex justify-between items-center py-1 border-b border-border/30">
                                        <span className="text-muted-foreground">{t("general_module.status")}</span>
                                        <Badge variant={getComplainStatusVariant(complainData.status)}>
                                            {t(getComplainStatusLabelKey(complainData.status))}
                                        </Badge>
                                    </div>

                                    {complainData?.createdAt && (
                                        <div className="flex justify-between items-center py-1">
                                            <span className="text-muted-foreground">{t("common.created_at")}</span>
                                            <span className="font-medium text-foreground">
                                                {formatDateInTimezone(complainData.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
                {mediaPreviewModal && (
                    <SwiperSupportImagePreviewModal
                        modalOpen={mediaPreviewModal}
                        modelClose={handleMediaModalClose}
                        mediaItems={mediaItems}
                        initialIndex={initialMediaIndex}
                    />
                )}
                {openReplyModal && (
                    <ComplainReplayModal
                        open={openReplyModal}
                        close={handleReplayModalClose}
                        editData={editReplyData}
                        t={t}
                    />
                )}
                {openApproveModal && complainData && (
                    <ApproveComplainModal
                        open={openApproveModal}
                        close={() => {
                            setOpenApproveModal(false);
                            refetch();
                        }}
                        complain={complainData}
                        t={t}
                        mode={approveModalMode}
                        listQueryKey="get-complain-details"
                    />
                )}
                {openHistoryModal && complainData && (
                    <ComplainHistoryModal
                        open={openHistoryModal}
                        close={() => setOpenHistoryModal(false)}
                        complainId={complainData._id}
                        complainSubject={complainData.subject}
                        t={t}
                    />
                )}
        </>
    );
};

export default ComplainDetails;
