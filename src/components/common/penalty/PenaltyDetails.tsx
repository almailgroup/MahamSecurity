"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Loader, AlertCircle, Calendar, User, Building2, FileText, MapPin, Map as MapIcon } from "lucide-react";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { getPenaltyByIdApi, reviewPenaltyApi, revokePenaltyApi } from "@/actions/penaltyAction";
import { Badge } from "@/components/ui/badge";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType, PenaltyStatus } from "@/actions/clientCommon";
import { toast } from "react-toastify";
import RejectPenaltyModal from "@/modals/RejectPenaltyModal";
import ApprovePenaltyModal from "@/modals/ApprovePenaltyModal";
import RevokePenaltyModal from "@/modals/RevokePenaltyModal";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { buildS3ThumbnailKey, s3PublicUrl } from "@/helpers/s3ThumbnailHelper";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import permissionProvider from "@/context/PermissionProvider";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { getLocalizedText } from "@/utils/multiLangUtils";
import { withWorkforceQuery } from "@/helpers/workforceUrlHelper";

interface Props {
    t: (key: string) => string;
    lng: string;
}

const formatAmount = (amount: number | null | undefined): string => {
    if (amount === null || amount === undefined) return "-";
    return amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2);
};

const PenaltyDetails = ({ t, lng }: Props) => {
    const router = useRouter();
    const params = useParams() as { webUser: string };
    const { webUser } = params;
    const searchParams = useSearchParams();
    const penaltyId = searchParams?.get("id");
    const workforceFromUrl = searchParams?.get("workforce");
    const queryClient = useQueryClient();
    /** Prefer history so Back returns to payroll penalty modal (or prior list) with the same tab. */
    const handleBack = () => {
        if (typeof window !== "undefined" && window.history.length > 1) {
            router.back();
            return;
        }
        router.push(
            withWorkforceQuery(`/${lng}/${webUser}/penalties/list`, workforceFromUrl)
        );
    };

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const userType = adminData?.userType;
    const companyTimezone = adminData?.attendanceTimezone || "UTC";
    const { permissions } = permissionProvider();

    // Edit state for Company Penalty Amount
    const [companyPenaltyAmount, setCompanyPenaltyAmount] = useState<string>("");
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
    const [isRevokeModalOpen, setIsRevokeModalOpen] = useState(false);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState("");
    const [submitLoading, setSubmitLoading] = useState(false);

    // Fetch penalty details
    const { data: penaltyRes, isFetching } = useQuery(
        ["penaltyDetails", penaltyId],
        async () => {
            if (!penaltyId) return null;
            return await getPenaltyByIdApi(penaltyId);
        },
        {
            enabled: !!penaltyId,
            refetchOnWindowFocus: false,
            onSuccess: (res) => {
                if (res?.data) {
                    setCompanyPenaltyAmount(
                        res.data.companyPenaltyAmount !== null && res.data.companyPenaltyAmount !== undefined
                            ? String(res.data.companyPenaltyAmount)
                            : String(res.data.sitePenaltyAmount)
                    );
                }
            }
        }
    );

    const { mutateAsync: reviewPenalty } = useMutation(
        async (data: { status: PenaltyStatus.APPROVED | PenaltyStatus.REJECTED; companyPenaltyAmount?: number | null; rejectReason?: string | null }) => {
            if (!penaltyId) throw new Error("Penalty ID is missing");
            return await reviewPenaltyApi(penaltyId, data);
        },
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    toast.error(data?.error?.error || t("common.failed"));
                } else {
                    toast.success(data?.message || t("penalty.success_reviewed"));
                    queryClient.invalidateQueries(["penaltiesList"]);
                    queryClient.invalidateQueries(["penaltyDetails", penaltyId]);
                    queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                    setIsRejectModalOpen(false);
                    handleBack();
                }
                setSubmitLoading(false);
            },
            onError: (err: any) => {
                toast.error(err?.message || t("common.failed"));
                setSubmitLoading(false);
            }
        }
    );

    const handleApproveOpen = () => {
        setIsApproveModalOpen(true);
    };

    const handleApproveSubmit = async (companyPenaltyAmountValue: number | null) => {
        setSubmitLoading(true);
        try {
            await reviewPenalty({
                status: PenaltyStatus.APPROVED,
                companyPenaltyAmount: companyPenaltyAmountValue,
            });
        } catch {
            setSubmitLoading(false);
        }
    };

    const handleRejectSubmit = async (reason: string) => {
        setSubmitLoading(true);
        const finalAmount = companyPenaltyAmount === "" ? null : Number(companyPenaltyAmount);
        try {
            const res = await reviewPenalty({
                status: PenaltyStatus.REJECTED,
                companyPenaltyAmount: finalAmount,
                rejectReason: reason,
            });
            if (res?.status === 2) {
                return;
            }
            setIsRejectModalOpen(false);
        } catch {
            setSubmitLoading(false);
        }
    };

    const { mutateAsync: revokePenalty } = useMutation(
        async (data: { revokeReason?: string; attendanceAction?: "approve" | "keep_previous" }) => {
            if (!penaltyId) throw new Error("Penalty ID is missing");
            return await revokePenaltyApi(penaltyId, data);
        },
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    toast.error(data?.error?.error || t("common.failed"));
                } else {
                    toast.success(data?.message || t("penalty.revoke_success") || "Penalty revoked");
                    queryClient.invalidateQueries(["penaltiesList"]);
                    queryClient.invalidateQueries(["penaltyDetails", penaltyId]);
                    queryClient.invalidateQueries(["attendance-list"]);
                    queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
                    setIsRevokeModalOpen(false);
                    handleBack();
                }
                setSubmitLoading(false);
            },
            onError: (err: any) => {
                toast.error(err?.message || t("common.failed"));
                setSubmitLoading(false);
            },
        }
    );

    const handleRevokeSubmit = async (payload: {
        revokeReason?: string;
        attendanceAction?: "approve" | "keep_previous";
    }) => {
        setSubmitLoading(true);
        try {
            await revokePenalty(payload);
        } catch {
            setSubmitLoading(false);
        }
    };

    const getStatusBadge = (status: any) => {
        switch (status) {
            case PenaltyStatus.APPROVED:
            case "APPROVED":
                return <Badge variant="lightSuccess" className="px-3 py-1 text-sm font-semibold">{t("penalty.approved") || "Approved"}</Badge>;
            case PenaltyStatus.REJECTED:
            case "REJECTED":
                return <Badge variant="lightDanger" className="px-3 py-1 text-sm font-semibold">{t("penalty.rejected") || "Rejected"}</Badge>;
            case PenaltyStatus.REVOKED:
            case "REVOKED":
                return <Badge variant="lightWarning" className="px-3 py-1 text-sm font-semibold">{t("penalty.revoked") || "Revoked"}</Badge>;
            case PenaltyStatus.PENDING:
            case "PENDING":
            default:
                return <Badge variant="lightWarning" className="px-3 py-1 text-sm font-semibold">{t("penalty.pending") || "Pending"}</Badge>;
        }
    };

    if (isFetching) {
        return (
            <div className="flex justify-center items-center py-40">
                <Loader className="w-10 h-10 animate-spin text-primary" />
            </div>
        );
    }

    const penalty = penaltyRes?.data;

    const canView = userType !== UserType.COMPANY_ROLE || permissions.includes("penalty_view");
    const canReview = userType === UserType.COMPANY || (userType === UserType.COMPANY_ROLE && permissions.includes("penalty_review"));
    const canRevoke = canReview;

    if (!canView) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground bg-card border border-border rounded-xl">
                <AlertCircle className="w-12 h-12 mb-3 text-destructive" />
                <p className="text-lg font-medium">{t("common.not_authorized") || "You are not authorized to view this page."}</p>
                <Button variant="outline" className="mt-4" onClick={handleBack}>
                    {t("common.back") || "Back"}
                </Button>
            </div>
        );
    }

    if (!penalty) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground bg-card border border-border rounded-xl">
                <AlertCircle className="w-12 h-12 mb-3 text-destructive" />
                <p className="text-lg font-medium">{t("penalty.not_found") || "Penalty request not found"}</p>
                <Button variant="outline" className="mt-4" onClick={handleBack}>
                    {t("common.back") || "Back"}
                </Button>
            </div>
        );
    }

    const isPending = penalty.status === PenaltyStatus.PENDING || penalty.status === "PENDING";
    const isApproved = penalty.status === PenaltyStatus.APPROVED || penalty.status === "APPROVED";
    const isRevoked = penalty.status === PenaltyStatus.REVOKED || penalty.status === "REVOKED";

    // GeoJSON stores [longitude, latitude]; Google Maps expects "latitude,longitude".
    const coordinates = penalty.location?.coordinates;
    const mapQuery =
        Array.isArray(coordinates) &&
        coordinates.length === 2 &&
        Number.isFinite(Number(coordinates[0])) &&
        Number.isFinite(Number(coordinates[1]))
            ? `${coordinates[1]},${coordinates[0]}`
            : null;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    {isPending && canReview && (
                        <div className="flex items-center gap-3">
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setIsRejectModalOpen(true)}
                                disabled={submitLoading}
                            >
                                {t("penalty.reject") || "Reject"}
                            </Button>
                            <Button
                                size="sm"
                                variant="default"
                                onClick={handleApproveOpen}
                                disabled={submitLoading}
                            >
                                {t("penalty.approve") || "Approve"}
                            </Button>
                        </div>
                    )}
                    {isApproved && canRevoke && (
                        <div className="flex items-center gap-3">
                            <Button
                                size="sm"
                                variant="danger"
                                onClick={() => setIsRevokeModalOpen(true)}
                                disabled={submitLoading}
                            >
                                {t("penalty.revoke") || "Revoke"}
                            </Button>
                        </div>
                    )}
                </div>
                <Button
                    variant="ghost"
                    className="flex items-center gap-1 hover:bg-muted"
                    onClick={handleBack}
                >
                    <ArrowLeft size={18} />
                    {t("penalty.back") || t("common.back") || "Back"}
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Card: Main Details */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-6">
                        <div className="flex items-center justify-between border-b border-border pb-4">
                            <div>
                                <h2 className="text-xl font-bold text-foreground">{t("penalty.details")}</h2>
                                <div className="flex flex-col gap-1 mt-1">
                                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                                        <Calendar size={14} />
                                        {t("penalty.date") || "Date"}: {formatDateInTimezone(penalty.date || penalty.createdAt, companyTimezone, "DD-MM-YYYY")}
                                    </p>
                                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                                        <Calendar size={14} />
                                        {t("penalty.created_date")}: {formatDateInTimezone(penalty.createdAt, companyTimezone, "DD-MM-YYYY HH:mm")}
                                    </p>
                                </div>
                            </div>
                            <div>{getStatusBadge(penalty.status)}</div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="flex items-start gap-3">
                                <User className="w-5 h-5 text-primary mt-0.5" />
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground">{t("penalty.guard_name")}</h4>
                                    <p className="text-base font-semibold text-foreground mt-0.5">{penalty.guardName}</p>
                                    <p className="text-sm text-muted-foreground">{penalty.guardId?.email}</p>
                                    <p className="text-sm text-muted-foreground">{penalty.guardId?.mobile}</p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <Building2 className="w-5 h-5 text-primary mt-0.5" />
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground">{t("penalty.site_name")}</h4>
                                    <p className="text-base font-semibold text-foreground mt-0.5">{penalty.siteName}</p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <User className="w-5 h-5 text-primary mt-0.5" />
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground">{t("penalty.created_by") || "Created By"}</h4>
                                    <p className="text-base font-semibold text-foreground mt-0.5">{penalty.createdByName || "-"}</p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <FileText className="w-5 h-5 text-primary mt-0.5" />
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground">
                                        {t("penalty.penalty_option") || "Penalty Option"}
                                    </h4>
                                    <p className="text-base font-semibold text-foreground mt-0.5">
                                        {getLocalizedText(penalty.penaltyOptionId?.title, lng)}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {penalty.comments?.trim() ? (
                            <div className="border-t border-border pt-4">
                                <h4 className="text-sm font-medium text-muted-foreground mb-2">{t("penalty.site_comments")}</h4>
                                <Textarea
                                    value={penalty.comments}
                                    disabled
                                    className="bg-muted/50 text-foreground cursor-default resize-none"
                                    rows={4}
                                />
                            </div>
                        ) : null}

                        {mapQuery && (
                            <div className="border-t border-border pt-4">
                                <h4 className="text-sm font-medium text-muted-foreground mb-2 flex items-center gap-1">
                                    <MapPin size={14} />
                                    {t("site.location")}
                                </h4>
                                <div className="overflow-hidden rounded-lg border border-border">
                                    <iframe
                                        title={t("site.location")}
                                        width="100%"
                                        height="260"
                                        style={{ border: 0 }}
                                        loading="lazy"
                                        allowFullScreen
                                        referrerPolicy="no-referrer-when-downgrade"
                                        src={`https://maps.google.com/maps?q=${mapQuery}&z=15&output=embed`}
                                    />
                                    <div className="flex items-center gap-2 border-t border-border p-3">
                                        <MapIcon size={16} className="text-primary" />
                                        <a
                                            href={`https://www.google.com/maps?q=${mapQuery}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-sm font-semibold text-primary hover:underline"
                                        >
                                            {t("sos.open_in_google_maps")}
                                        </a>
                                    </div>
                                </div>
                            </div>
                        )}

                        {Array.isArray(penalty.attachments) && penalty.attachments.length > 0 && (
                            <div className="border-t border-border pt-4">
                                <h4 className="text-sm font-medium text-muted-foreground mb-2">
                                    {t("penalty.image") || "Image"}
                                </h4>
                                <div className="flex flex-wrap gap-2">
                                    {penalty.attachments.map((file: any, index: number) => {
                                        const filePath = file?.path || file?.fileUrl || "";
                                        const fileName = file?.name || `Image ${index + 1}`;
                                        const originalHref = filePath
                                            ? filePath.startsWith("http")
                                                ? filePath
                                                : `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${filePath}`
                                            : "";
                                        const thumbHref =
                                            (file?.thumbnail
                                                ? `${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${file.thumbnail}`
                                                : null) ||
                                            s3PublicUrl(buildS3ThumbnailKey(filePath)) ||
                                            originalHref;
                                        return originalHref ? (
                                            <button
                                                type="button"
                                                key={`${filePath}-${index}`}
                                                title={fileName}
                                                className="relative h-20 w-20 overflow-hidden rounded-lg border border-border"
                                                onClick={() => {
                                                    setImagePreviewLink(originalHref);
                                                    setImagePreviewModal(true);
                                                }}
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={thumbHref}
                                                    alt={fileName}
                                                    className="h-full w-full object-cover"
                                                    onError={(e) => {
                                                        if (
                                                            originalHref &&
                                                            e.currentTarget.src !== originalHref
                                                        ) {
                                                            e.currentTarget.src = originalHref;
                                                        }
                                                    }}
                                                />
                                            </button>
                                        ) : (
                                            <div
                                                key={`image-${index}`}
                                                className="flex h-20 w-20 items-center justify-center rounded-lg border border-border bg-muted/30 text-xs text-muted-foreground"
                                            >
                                                {fileName}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Audit Details */}
                        {!isPending && (
                            <div className="border-t border-border pt-4 bg-muted/20 p-4 rounded-lg space-y-3">
                                <h4 className="text-sm font-semibold text-foreground">
                                    {isRevoked
                                        ? t("penalty.revoke_details") || "Revoke Audit Information"
                                        : t("penalty.review_details") || "Review Audit Information"}
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                    <div>
                                        <span className="text-muted-foreground">
                                            {isRevoked
                                                ? t("penalty.revoked_by_label") || "Revoked By"
                                                : t("penalty.reviewed_by")}
                                            :{" "}
                                        </span>
                                        <span className="font-medium text-foreground">{penalty.actionByName || "-"}</span>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">
                                            {isRevoked
                                                ? t("penalty.revoked_at") || "Revoked At"
                                                : t("penalty.reviewed_at")}
                                            :{" "}
                                        </span>
                                        <span className="font-medium text-foreground">
                                            {penalty.actionAt ? formatDateInTimezone(penalty.actionAt, companyTimezone, "DD-MM-YYYY HH:mm") : "-"}
                                        </span>
                                    </div>
                                    {(penalty.status === PenaltyStatus.REJECTED || penalty.status === "REJECTED") && (
                                        <div className="md:col-span-3 border-t border-border/50 pt-2 mt-2">
                                            <span className="text-destructive font-medium">{t("penalty.reject_reason")}: </span>
                                            <p className="text-foreground mt-1 bg-destructive/5 p-3 rounded border border-destructive/10">{penalty.rejectReason}</p>
                                        </div>
                                    )}
                                    {isRevoked && (
                                        <div className="md:col-span-3 border-t border-border/50 pt-2 mt-2">
                                            <span className="text-muted-foreground font-medium">{t("penalty.revoke_reason") || "Revoke Reason"}: </span>
                                            <p className="text-foreground mt-1 bg-muted/50 p-3 rounded border border-border">
                                                {penalty.revokeReason?.trim() || "-"}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Card: Financials & Action Panel */}
                <div className="space-y-6">
                    <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-6">
                        <h3 className="text-lg font-bold text-foreground border-b border-border pb-3">
                            {t("penalty.penalty_amount") || "Financial Review"}
                        </h3>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1">
                                    {t("penalty.site_penalty_amount")}
                                </label>
                                <div className="text-2xl font-bold text-foreground">
                                    {formatAmount(penalty.sitePenaltyAmount)}
                                </div>
                            </div>
                            {penalty.companyPenaltyAmount > 0 &&
                                (penalty.status === PenaltyStatus.APPROVED ||
                                    penalty.status === "APPROVED" ||
                                    isRevoked) && (
                                <div>
                                    <label className="block text-sm font-medium text-muted-foreground mb-1">
                                        {t("penalty.company_penalty_amount")}
                                    </label>
                                    <div className="text-2xl font-bold text-foreground">
                                        {formatAmount(penalty.companyPenaltyAmount)}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <ApprovePenaltyModal
                open={isApproveModalOpen}
                close={() => setIsApproveModalOpen(false)}
                sitePenaltyAmount={penalty?.sitePenaltyAmount ?? 0}
                siteComment={penalty?.comments ?? ""}
                defaultCompanyPenaltyAmount={companyPenaltyAmount !== "" ? Number(companyPenaltyAmount) : null}
                employeeName={penalty?.guardName ?? null}
                guardId={
                    typeof penalty?.guardId === "object" && penalty?.guardId
                        ? penalty.guardId._id
                        : penalty?.guardId
                }
                penaltyDate={
                    penalty?.date || penalty?.createdAt
                        ? formatDateInTimezone(penalty.date || penalty.createdAt, companyTimezone, "YYYY-MM-DD")
                        : null
                }
                companyTimezone={companyTimezone}
                t={t}
                onSubmit={handleApproveSubmit}
            />
            <RejectPenaltyModal
                open={isRejectModalOpen}
                close={() => setIsRejectModalOpen(false)}
                onSubmit={handleRejectSubmit}
                t={t}
            />
            <RevokePenaltyModal
                open={isRevokeModalOpen}
                close={() => setIsRevokeModalOpen(false)}
                onSubmit={handleRevokeSubmit}
                t={t}
                isDayFinalAttendanceAction={Boolean(penalty?.isDayFinalAttendanceAction)}
                previousActionExists={Boolean(penalty?.hasPreviousDayFinalAction)}
                previousActionLabel={penalty?.previousDayFinalActionLabel}
                previousRejectionActionType={penalty?.previousDayFinalRejectionActionType}
                previousPenaltyAmount={penalty?.previousDayFinalPenaltyAmount}
            />
            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={() => {
                        setImagePreviewLink("");
                        setImagePreviewModal(false);
                    }}
                    imagePreview={imagePreviewLink}
                />
            )}
        </div>
    );
};

export default PenaltyDetails;
