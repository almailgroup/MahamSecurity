"use client";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Badge } from "@/components/ui/badge";
import { useRouter, useSearchParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import Error404Container from "@/components/Other/Error/Error404";
import {
    approveAttendanceApproval,
    getAttendanceApprovalDetail,
    AttendanceApprovalPayload,
} from "@/actions/attendanceApprovalAction";
import { ArrowLeft, Clock, User } from "lucide-react";
import Loading2 from "../loader2";
import Swal from "sweetalert2";
import AttendanceApprovalRejectModal from "@/modals/AttendanceApprovalRejectModal";
import { AttendanceApprovalStatus, AttendanceApprovalType, UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import moment from "moment-timezone";

const AttendanceApprovalDetails = ({ t }: { t: TranslationFunction }) => {
    const { navigateTo } = useAppNavigation();
    const router = useRouter();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const approvalId = searchParams.get("id");
    const [showError404, setShowError404] = useState(false);
    const [openModal, setOpenModal] = useState(false);
    const [editData, setEditData] = useState<AttendanceApprovalPayload | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    useEffect(() => {
        if (!approvalId) {
            router.push("/attendance-approval");
        }
    }, [approvalId, router]);

    const { data: approvalData, isFetching, refetch } = useQuery(
        useMemo(() => ["attendance-approval-detail", approvalId], [approvalId]),
        async () => {
            const response = await getAttendanceApprovalDetail(approvalId!);
            if (response?.status == 2) {
                handleApiError(response);
            }
            if (response?.errorCode == 400 || response?.errorCode == 404 || response?.errorCode == 500) {
                setShowError404(true);
            }
            return response?.data as AttendanceApprovalPayload;
        },
        {
            enabled: !!approvalId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const formatDateTime = (value?: string) => {
        if (!value) return "-";
        return `${formatDateInTimezone(value, companyTimezone)} ${moment.tz(value, companyTimezone).format("HH:mm")}`;
    };

    const getTypeLabel = (type?: number) => {
        if (type === AttendanceApprovalType.EARLY_CHECK_OUT) return t("attendance.approval_type_early_checkout");
        return t("attendance.approval_type_late_checkin");
    };

    const getStatusLabel = (status?: number) => {
        const labels: Record<number, string> = {
            [AttendanceApprovalStatus.PENDING]: t("leave.pending"),
            [AttendanceApprovalStatus.APPROVED]: t("leave.approved"),
            [AttendanceApprovalStatus.REJECTED]: t("leave.rejected"),
        };
        return status ? labels[status] || "-" : "-";
    };

    const canApprove =
        approvalData?.status === AttendanceApprovalStatus.PENDING &&
        ((adminData?.userType === UserType.COMPANY && !approvalData?.companyApprovedBy) ||
            (adminData?.userType === UserType.SITES && !approvalData?.siteApprovedBy));

    const handleApprove = async () => {
        if (!approvalData) return;

        const confirmed = await Swal.fire({
            title: t("attendance.approval_confirm_title"),
            text: t("attendance.approval_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                const response = await approveAttendanceApproval({ approvalRequestId: approvalData._id });
                if (response.status == 2) {
                    Swal.fire(t("common.error"), response.error?.error || t("attendance.approval_failed"), "error");
                    return false;
                }
                Swal.fire(t("common.success"), response.message || t("attendance.approval_success"), "success");
                return true;
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    if (showError404) return <Error404Container />;

    if (isFetching || !approvalData) {
        return <Loading2 />;
    }

    return (
        <>
            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <Button variant="outline" onClick={() => navigateTo("attendance-approval")}>
                        <ArrowLeft className="size-4 me-2" />
                        {t("attendance.approval_back_to_list")}
                    </Button>

                    {canApprove && (
                        <div className="flex gap-2">
                            <Button variant="default" onClick={handleApprove}>
                                {t("general_module.approved")}
                            </Button>
                            <Button
                                variant="destructive"
                                onClick={() => {
                                    setEditData(approvalData);
                                    setOpenModal(true);
                                }}
                            >
                                {t("general_module.rejected")}
                            </Button>
                        </div>
                    )}
                </div>

                <div className="rounded-xl border bg-card p-6 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-xl font-semibold">{t("attendance.approval_details")}</h2>
                        <Badge
                            variant={
                                approvalData.status === AttendanceApprovalStatus.APPROVED
                                    ? "lightSuccess"
                                    : approvalData.status === AttendanceApprovalStatus.REJECTED
                                      ? "lightDanger"
                                      : "lightWarning"
                            }
                        >
                            {getStatusLabel(approvalData.status)}
                        </Badge>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex gap-3">
                            <User className="size-5 text-muted-foreground mt-0.5" />
                            <div>
                                <p className="text-sm text-muted-foreground">{t("attendance.guard_name")}</p>
                                <p className="font-medium">{approvalData.guard?.name || "-"}</p>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <Clock className="size-5 text-muted-foreground mt-0.5" />
                            <div>
                                <p className="text-sm text-muted-foreground">{t("attendance.approval_type")}</p>
                                <p className="font-medium">{getTypeLabel(approvalData.type)}</p>
                            </div>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_scheduled_time")}</p>
                            <p className="font-medium">{formatDateTime(approvalData.scheduledTime)}</p>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_actual_time")}</p>
                            <p className="font-medium">{formatDateTime(approvalData.actualTime)}</p>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_grace_minutes")}</p>
                            <p className="font-medium">{approvalData.graceMinutes ?? "-"}</p>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_deviation")}</p>
                            <p className="font-medium">
                                {approvalData.minutesDeviation ?? 0} {t("attendance.approval_minutes")}
                            </p>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_site_status")}</p>
                            <p className="font-medium">
                                {approvalData.siteApprovedBy ? t("leave.approved") : t("leave.pending")}
                            </p>
                        </div>

                        <div>
                            <p className="text-sm text-muted-foreground">{t("attendance.approval_company_status")}</p>
                            <p className="font-medium">
                                {approvalData.companyApprovedBy ? t("leave.approved") : t("leave.pending")}
                            </p>
                        </div>

                        {approvalData.rejectionReason && (
                            <div className="md:col-span-2">
                                <p className="text-sm text-muted-foreground">{t("attendance.approval_reject_reason")}</p>
                                <p className="font-medium">{approvalData.rejectionReason}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {openModal && (
                <AttendanceApprovalRejectModal
                    open={openModal}
                    close={() => {
                        setOpenModal(false);
                        setEditData(null);
                        refetch();
                    }}
                    editData={editData}
                    t={t}
                />
            )}
        </>
    );
};

export default AttendanceApprovalDetails;
