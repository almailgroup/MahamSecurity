"use client"
import { Button } from "@/components/ui/button"
import { useEffect, useMemo, useState } from "react"
import { useQuery } from "react-query"
import { Badge } from "@/components/ui/badge"
import { useRouter, useSearchParams } from "next/navigation"
import { handleApiError } from "@/lib/validation"
import moment from "moment"
import Error404Container from "@/components/Other/Error/Error404"
import { approveRejectLeave, getLeaveDetails, LeavePayload } from "@/actions/leaveAction"
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ArrowLeft, Calendar, Clock, User, FileText } from "lucide-react"
import Image from "next/image"
import IconPdf from "@/components/icons/IconPdf"
import ImagePreviewModal from "../ImagePreviewModal"
import Loading2 from "../loader2"
import Swal from "sweetalert2"
import LeaveRejectedModal from "@/modals/LeaveRejectModal"
import ApplyLeaveModal from "@/modals/ApplyLeaveModal"
import permissionProvider from "@/context/PermissionProvider"
import { UserType } from "@/actions/clientCommon"
import { useAuthStore } from "@/hooks/useAuthStore"
import { useAppNavigation } from "@/hooks/useAppNavigation"
const BASE_URL = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;

// Enums
export enum LeaveType {
    PAID = 1,
    UNPAID = 2,
    COMP_OFFS = 3,
    FLOATER = 4
}

export enum LeaveStatus {
    PENDING = 1,
    APPROVED = 2,
    REJECTED = 3,
    CANCELLED = 4
}

export enum LeaveDurationType {
    FIRST_HALF = 1,
    SECOND_HALF = 2,
    FULL_DAY = 3,
}

const LeaveDetails = ({ t }: { t: TranslationFunction }) => {
    const { navigateTo } = useAppNavigation();
    const router = useRouter()
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const leaveId: any = searchParams.get("id")
    const [showError404, setShowError404] = useState(false)
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [openModal, setOpenModal] = useState(false)
    const [editData, setEditData] = useState<LeavePayload | null>(null);
    const [editLeaveData, setEditLeaveData] = useState<LeavePayload | null>(null);
    const [openLeaveModal, setOpenLeaveModal] = useState(false)
    const { permissions } = permissionProvider();
    const useStore = useAuthStore();
    const { adminData } = useStore();

    useEffect(() => {
        if (!leaveId) {
            router.push('/leave');
        }
    }, [leaveId, router]);

    // Helper functions
    const getLeaveTypeLabel = (type: number) => {
        return t(`leave.types.${type}`, { defaultValue: "Unknown" });
    }

    const getLeaveStatusLabel = (status: number) => {
        const keyMap: Record<number, string> = {
            [LeaveStatus.PENDING]: "pending",
            [LeaveStatus.APPROVED]: "approved",
            [LeaveStatus.REJECTED]: "rejected",
            [LeaveStatus.CANCELLED]: "cancelled",
        };

        const key = keyMap[status];
        return t(`leave.${key}`, { defaultValue: "Unknown" });
    };

    const getBadgeClass = (status: number) => {
        switch (status) {
            case LeaveStatus.PENDING:
                return 'bg-yellow-100 text-yellow-800 border-yellow-200'; // lightWarning
            case LeaveStatus.APPROVED:
                return 'bg-green-100 text-green-800 border-green-200'; // lightSuccess
            case LeaveStatus.REJECTED:
                return 'bg-red-100 text-red-800 border-red-200'; // lightCancel
            case LeaveStatus.CANCELLED:
                return 'bg-red-100 text-red-800 border-red-200'; // lightCancel
            default:
                return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };


    const getDurationTypeLabel = (durationType: number) => {
        return t(`leave.duration_types.${durationType}`, { defaultValue: "Unknown" });
    };

    // Get leave details
    const { data: leaveData, isFetching: leaveFetching, refetch } = useQuery(
        useMemo(() => ["get-leave-details", leaveId], [leaveId]),
        async () => {
            const response = await getLeaveDetails(leaveId)
            if (response?.status == 2) {
                handleApiError(response)
            }
            if (response?.errorCode == 400 || response?.errorCode == 404 || response?.errorCode == 500) {
                setShowError404(true)
            }

            return response?.data
        },
        {
            enabled: !!leaveId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        },
    )

    // approve leave
    // approve leave
    const handleLeaveApprovedData = async (data: LeavePayload) => {
        const confirmed = await Swal.fire({
            title: t("leave.approveConfirmTitle"),
            text: t("leave.approveConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await approveRejectLeave({ leaveId: data?._id, status: 2 });
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("leave.failedToApprove"), "error");
                        return false;
                    } else {
                        Swal.fire(
                            t("common.success"),
                            t("leave.approveSuccess"),
                            "success"
                        );
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("leave.failedToApprove"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    const handleRejectData = (data: LeavePayload) => {
        setEditData(data)
        setOpenModal(true)
    }
    // Handle modal close
    const handleModalClose = () => {
        setOpenModal(false)
        setEditData(null)
    }

    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    const handleLeaveApplyData = (data: LeavePayload) => {
        setEditLeaveData(data)
        setOpenLeaveModal(true)
    }

    const handleLeaveApplyModalClose = () => {
        setOpenLeaveModal(false)
        setEditLeaveData(null)
    }

    if (showError404 || (!leaveId && !leaveFetching)) {
        return <Error404Container />
    }


    const handleIconClick = (pdf: any) => {
        const pdfUrl = BASE_URL + `/${pdf}`;
        window.open(pdfUrl, "_blank");
    };

    return (
        leaveFetching ? (
            <Loading2 />
        ) : (
            <>
                <div className="container mx-auto px-4 py-6 max-w-6xl">
                    <div className="mb-6 flex items-center justify-between">
                        {/* Left side - Back button */}
                        <Button
                            variant="lightPrimary"
                            size="sm"
                            onClick={() => navigateTo("leave")}
                            className="flex items-center gap-2"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            {t("general_module.back")}
                        </Button>

                        {/* Right side - Approve & Reject */}
                        {leaveData?.status === LeaveStatus.PENDING && (
                            <div className="flex gap-3">
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("leave_update"))) && (
                                        <Button
                                            size="sm"
                                            variant="lightPrimary"
                                            onClick={() => handleLeaveApplyData(leaveData)}
                                        >
                                            {t("leave.edit_leave")}
                                        </Button>
                                    )}
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("leave_status_update"))) && (
                                        <>
                                            <Button
                                                size="sm"
                                                variant="lightSuccess"
                                                onClick={() => handleLeaveApprovedData(leaveData)}
                                            >
                                                {t("leave.approve")}
                                            </Button>

                                            <Button
                                                size="sm"
                                                variant="lightDanger"
                                                onClick={() => handleRejectData(leaveData)}
                                            >
                                                {t("leave.reject")}
                                            </Button>
                                        </>
                                    )}
                            </div>
                        )}

                    </div>

                    <div className="grid gap-6">
                        {/* User Information */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center gap-2">
                                    <User className="w-5 h-5 text-primary" />
                                    <h2 className="text-lg font-semibold">{t("leave.user_info")}</h2>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="grid xl:grid-cols-2 sm:grid-cols-1 gap-4">
                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">
                                                {t("leave.user_name")}:&nbsp;
                                            </span>
                                            <span className="text-sm">{leaveData?.userId?.name || "-"}</span>
                                        </div>
                                    </div>
                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">
                                                {t("leave.user_email")}:&nbsp;
                                            </span>
                                            <span className="text-sm">{leaveData?.userId?.email || "-"}</span>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>


                        {/* Leave Information */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-5 h-5 text-primary" />
                                    <h2 className="text-lg font-semibold">{t("leave.leave_detail")}</h2>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="grid xl:grid-cols-4 lg:grid-cols-2 sm:grid-cols-2 grid-cols-1 gap-4 mb-4">
                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">{t("leave.status")}:&nbsp;</span>
                                            <Badge className={`${getBadgeClass(leaveData?.status)} text-sm`}>
                                                {/* {t(`leave.${getLeaveStatusLabel(leaveData?.status)?.toLowerCase()}`)} */}
                                                {getLeaveStatusLabel(leaveData?.status)}
                                            </Badge>
                                        </div>
                                    </div>

                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">{t("leave.leave_type")}:&nbsp;</span>
                                            <Badge className="bg-blue-100 text-blue-800 border-blue-200 text-sm">
                                                {t(`leave.types.${leaveData?.leaveType}`)}
                                            </Badge>
                                        </div>
                                    </div>

                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">{t("leave.total_days")}:&nbsp;</span>
                                            <span className="text-sm text-green-700">
                                                {leaveData?.totalDays || 0} {t("leave.days")}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">{t("leave.applied_on")}:&nbsp;</span>
                                            <span className="text-sm">
                                                {leaveData?.createdAt ? moment(leaveData.createdAt).format("DD MMM YYYY") : "-"}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="m-3">
                                    <h2>{t("leave.leave_date")}</h2>
                                </div>

                                <div className="border border-border rounded-lg bg-background overflow-hidden w-30">
                                    <div className="divide-y divide-border">
                                        {leaveData?.leaveDate && leaveData.leaveDate.length > 0 ? (
                                            leaveData.leaveDate.map((item: any, index: number) => (
                                                <div key={index} className="flex items-center justify-between p-3">
                                                    <div className="flex items-center gap-3">
                                                        <Badge className="bg-primary">
                                                            {moment(item.date).format("DD MMM YYYY")}
                                                        </Badge>
                                                    </div>
                                                    <Badge
                                                        className={`
                                            ${item.durationType === LeaveDurationType.FULL_DAY
                                                                ? "bg-purple-100 text-purple-800 border-purple-200"
                                                                : item.durationType === LeaveDurationType.FIRST_HALF
                                                                    ? "bg-blue-100 text-blue-800 border-blue-200"
                                                                    : "bg-amber-100 text-amber-800 border-amber-200"
                                                            }
                                            text-xs
                                        `}
                                                    >
                                                        {t(`leave.duration_types.${item.durationType}`)}
                                                    </Badge>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="p-4 text-center text-muted-foreground">
                                                {t("leave.no_available_leaves")}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Reason */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center gap-2">
                                    <FileText className="w-5 h-5 text-primary" />
                                    <h2 className="text-lg font-semibold">{t("leave.leave_reason")}</h2>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="bg-background border border-border p-4 rounded-lg">
                                    <p className="leading-relaxed text-sm">
                                        {leaveData?.reason ?? "-"}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Approval Information */}
                        {(leaveData?.status === LeaveStatus.APPROVED || leaveData?.status === LeaveStatus.REJECTED) && (
                            <Card>
                                <CardHeader>
                                    <div className="flex items-center gap-2">
                                        <Clock className="w-5 h-5 text-primary" />
                                        <h2 className="text-lg font-semibold">
                                            {leaveData.status === LeaveStatus.APPROVED ? t("leave.approval") : t("leave.rejection")} {t("leave.info")}
                                        </h2>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid xl:grid-cols-2 sm:grid-cols-1 gap-4">
                                        <div className="border border-border p-4 rounded-lg bg-background">
                                            <div className="flex items-start">
                                                <span className="text-primary text-sm font-medium whitespace-nowrap">
                                                    {leaveData.status === LeaveStatus.APPROVED ? t("leave.approved_by") : t("leave.rejected_by")}&nbsp;
                                                </span>
                                                <span className="text-sm">{leaveData?.approvedBy?.name || '-'}</span>
                                            </div>
                                        </div>
                                        <div className="border border-border p-4 rounded-lg bg-background">
                                            <div className="flex items-start">
                                                <span className="text-primary text-sm font-medium whitespace-nowrap">
                                                    {leaveData.status === LeaveStatus.APPROVED ? t("leave.approve_on") : t("leave.reject_on")}&nbsp;
                                                </span>
                                                <span className="text-sm">{leaveData?.approvedAt ? moment(leaveData.approvedAt).format('DD MMM YYYY, hh:mm A') : '-'}</span>
                                            </div>
                                        </div>
                                    </div>
                                    {leaveData?.rejectionReason && (
                                        <div className="mt-4">
                                            <p className="text-primary text-sm mb-3 mt-5 font-medium">{t("leave.rejection_reason")}:</p>
                                            <div className="border border-border p-4 rounded-lg bg-background">
                                                <p className="text-sm">{leaveData.rejectionReason}</p>
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}


                        {/* Attachments */}
                        {leaveData?.document && leaveData.document.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <div className="flex items-center gap-2">
                                        <FileText className="w-5 h-5 text-primary" />
                                        <h2 className="text-lg font-semibold">{t("leave.attachment")}</h2>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                                        {leaveData.document
                                            .map((attachment: any, idx: number) => {
                                                const imageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
                                                const isImageFile = imageTypes.includes(attachment.fileType);

                                                return (
                                                    <div
                                                        key={idx}
                                                        className="border border-border p-2 rounded-lg bg-background flex flex-col items-center justify-center"
                                                    >
                                                        {isImageFile ? (
                                                            <Image
                                                                onClick={() => handleClickImage(`${BASE_URL}/${attachment.fileUrl}`)}
                                                                src={`${BASE_URL}/${attachment.fileUrl}`}
                                                                alt="media"
                                                                height={180}
                                                                width={200}
                                                                className="object-cover cursor-pointer"
                                                            />
                                                        ) : <div
                                                            className="w-full h-[140px] flex flex-col items-center justify-center cursor-pointer"
                                                            onClick={() => handleIconClick(attachment.fileUrl)}
                                                        >
                                                            <IconPdf className="w-[40%]" />
                                                        </div>
                                                        }
                                                    </div>
                                                );
                                            })}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {imagePreviewModal && (
                            <ImagePreviewModal
                                modalOpen={imagePreviewModal}
                                modelClose={handleImageModalClose}
                                imagePreview={imagePreviewLink}
                            />
                        )}
                        {openModal && (
                            <LeaveRejectedModal
                                open={openModal}
                                close={handleModalClose}
                                editData={editData}
                                t={t}
                            />
                        )}
                        {openLeaveModal && (
                            <ApplyLeaveModal
                                open={openLeaveModal}
                                close={handleLeaveApplyModalClose}
                                editData={editLeaveData}
                                t={t}
                            />
                        )}
                    </div>
                </div >
            </>
        )
    )
}

export default LeaveDetails