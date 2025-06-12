"use client"
import { Button } from "@/components/ui/button"
import { useEffect, useMemo, useState } from "react"
import { useQuery } from "react-query"
import Loading from "../loader"
import { Badge } from "@/components/ui/badge"
import { useRouter, useSearchParams } from "next/navigation"
import { handleApiError } from "@/lib/validation"
import moment from "moment"
import Error404Container from "@/components/Other/Error/Error404"
import { approveRejectLeave, getLeaveDetails, LeavePayload } from "@/actions/leaveAction"
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { ArrowLeft, Calendar, Clock, User, FileText, CheckCircle, XCircle, AlertCircle } from "lucide-react"
import Image from "next/image"
import IconPdf from "@/components/icons/IconPdf"
import ImagePreviewModal from "../ImagePreviewModal"
import Loading2 from "../loader2"
import Swal from "sweetalert2"
import LeaveRejectedModal from "@/modals/LeaveRejectModal"
import ApplyLeaveModal from "@/modals/ApplyLeaveModal"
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

const LeaveDetails = ({ t }: { t: (key: string) => string }) => {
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

    useEffect(() => {
        if (!leaveId) {
            router.push('/leave');
        }
    }, [leaveId, router]);

    // Helper functions
    const getLeaveTypeLabel = (type: number) => {
        switch (type) {
            case LeaveType.PAID: return 'Paid Leave'
            case LeaveType.UNPAID: return 'Unpaid Leave'
            case LeaveType.COMP_OFFS: return 'Comp Offs'
            case LeaveType.FLOATER: return 'Floater'
            default: return 'Unknown'
        }
    }

    const getLeaveStatusLabel = (status: number) => {
        switch (status) {
            case LeaveStatus.PENDING:
                return 'Pending';
            case LeaveStatus.APPROVED:
                return 'Approved';
            case LeaveStatus.REJECTED:
                return 'Rejected';
            case LeaveStatus.CANCELLED:
                return 'Cancelled';
            default:
                return 'Unknown';
        }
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
        switch (durationType) {
            case LeaveDurationType.FIRST_HALF: return 'First Half'
            case LeaveDurationType.SECOND_HALF: return 'Second Half'
            case LeaveDurationType.FULL_DAY: return 'Full Day'
            default: return 'Unknown'
        }
    }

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
    const handleLeaveApprovedData = async (data: LeavePayload) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Are you sure, you want approve this leave?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await approveRejectLeave({ leaveId: data?._id, status: 2 });
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to approve leave", "error");
                        return false
                    } else {
                        Swal.fire(
                            "Success",
                            `This leave has been approved successfully`,
                            "success"
                        );
                        return true
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to approve leave", "error")
                    return false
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
                            onClick={() => router.back()}
                            className="flex items-center gap-2"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back
                        </Button>

                        {/* Right side - Approve & Reject */}
                        {leaveData?.status === LeaveStatus.PENDING && (
                            <div className="flex gap-3">
                                <Button
                                    size="sm"
                                    variant="lightPrimary"
                                    onClick={() => handleLeaveApplyData(leaveData)}
                                >
                                    Edit Leave
                                </Button>

                                <Button
                                    size="sm"
                                    variant="lightSuccess"
                                    onClick={() => handleLeaveApprovedData(leaveData)}
                                >
                                    Approve
                                </Button>
                                <Button
                                    size="sm"
                                    variant="lightDanger"
                                    onClick={() => handleRejectData(leaveData)}
                                >
                                    Reject
                                </Button>
                            </div>
                        )}
                    </div>

                    <div className="grid gap-6">
                        {/* User Information */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center gap-2">
                                    <User className="w-5 h-5 text-primary" />
                                    <h2 className="text-lg font-semibold">User Information</h2>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="grid xl:grid-cols-2 sm:grid-cols-1 gap-4">
                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">User Name:&nbsp;</span>
                                            <span className="text-sm">{leaveData?.userId?.name || '-'}</span>
                                        </div>
                                    </div>
                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">User Email:&nbsp;</span>
                                            <span className="text-sm">{leaveData?.userId?.email || '-'}</span>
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
                                    <h2 className="text-lg font-semibold">Leave Information</h2>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="grid xl:grid-cols-4 lg:grid-cols-2 sm:grid-cols-2 grid-cols-1 gap-4 mb-4">
                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">Leave Status:&nbsp;</span>
                                            <Badge className={`${getBadgeClass(leaveData?.status)} text-sm`}>
                                                {getLeaveStatusLabel(leaveData?.status)}
                                            </Badge>
                                        </div>
                                    </div>
                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">Leave Type:&nbsp;</span>
                                            <Badge className="bg-blue-100 text-blue-800 border-blue-200 text-sm">
                                                {getLeaveTypeLabel(leaveData?.leaveType)}
                                            </Badge>
                                        </div>
                                    </div>
                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">Total Days:&nbsp;</span>
                                            <span className="text-sm text-green-700">
                                                {leaveData?.totalDays || 0} day{leaveData?.totalDays !== 1 ? "s" : ""}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="border border-border p-4 rounded-lg bg-background">
                                        <div className="flex items-start">
                                            <span className="text-primary text-sm font-medium whitespace-nowrap">Applied On:&nbsp;</span>
                                            <span className="text-sm">
                                                {leaveData?.createdAt ? moment(leaveData.createdAt).format("DD MMM YYYY") : "-"}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="m-3"> <h2>Leave Date</h2></div>

                                {/* Leave Dates with Duration Types */}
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
                                                        {getDurationTypeLabel(item.durationType)}
                                                    </Badge>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="p-4 text-center text-muted-foreground">No leave dates available</div>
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
                                    <h2 className="text-lg font-semibold">Leave Reason</h2>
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
                                            {leaveData.status === LeaveStatus.APPROVED ? 'Approval' : 'Rejection'} Information
                                        </h2>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid xl:grid-cols-2 sm:grid-cols-1 gap-4">
                                        <div className="border border-border p-4 rounded-lg bg-background">
                                            <div className="flex items-start">
                                                <span className="text-primary text-sm font-medium whitespace-nowrap">
                                                    {leaveData.status === LeaveStatus.APPROVED ? 'Approved By:' : 'Rejected By:'}&nbsp;
                                                </span>
                                                <span className="text-sm">{leaveData?.approvedBy?.name || '-'}</span>
                                            </div>
                                        </div>
                                        <div className="border border-border p-4 rounded-lg bg-background">
                                            <div className="flex items-start">
                                                <span className="text-primary text-sm font-medium whitespace-nowrap">
                                                    {leaveData.status === LeaveStatus.APPROVED ? 'Approved On:' : 'Rejected On:'}&nbsp;
                                                </span>
                                                <span className="text-sm">{leaveData?.approvedAt ? moment(leaveData.approvedAt).format('DD MMM YYYY, hh:mm A') : '-'}</span>
                                            </div>
                                        </div>
                                    </div>
                                    {leaveData?.rejectionReason && (
                                        <div className="mt-4">
                                            <p className="text-primary text-sm mb-3 mt-5 font-medium">Rejection Reason:</p>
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
                                        <h2 className="text-lg font-semibold">Attachments</h2>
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