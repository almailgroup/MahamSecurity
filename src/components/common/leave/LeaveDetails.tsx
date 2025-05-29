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
import { getLeaveDetails } from "@/actions/leaveAction"
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { ArrowLeft, Calendar, Clock, User, FileText, CheckCircle, XCircle, AlertCircle } from "lucide-react"
import Image from "next/image"
import IconPdf from "@/components/icons/IconPdf"
import ImagePreviewModal from "../ImagePreviewModal"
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
    REJECTED = 3
}

export enum LeaveDurationType {
    FIRST_HALF = 1,
    SECOND_HALF = 2,
    FULL_DAY = 3,
}

const LeaveDetails = ({ t }: { t: (key: string) => string }) => {
    const router = useRouter()
    const searchParams = useSearchParams()
    const leaveId: any = searchParams.get("id")
    const [showError404, setShowError404] = useState(false)
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");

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
            case LeaveStatus.PENDING: return 'Pending'
            case LeaveStatus.APPROVED: return 'Approved'
            case LeaveStatus.REJECTED: return 'Rejected'
            default: return 'Unknown'
        }
    }

    const getLeaveStatusColor = (status: number) => {
        switch (status) {
            case LeaveStatus.PENDING: return 'bg-yellow-100 text-yellow-800 border-yellow-200'
            case LeaveStatus.APPROVED: return 'bg-green-100 text-green-800 border-green-200'
            case LeaveStatus.REJECTED: return 'bg-red-100 text-red-800 border-red-200'
            default: return 'bg-gray-100 text-gray-800 border-gray-200'
        }
    }

    const getLeaveStatusIcon = (status: number) => {
        switch (status) {
            case LeaveStatus.PENDING: return <AlertCircle className="w-4 h-4" />
            case LeaveStatus.APPROVED: return <CheckCircle className="w-4 h-4" />
            case LeaveStatus.REJECTED: return <XCircle className="w-4 h-4" />
            default: return <AlertCircle className="w-4 h-4" />
        }
    }

    const getDurationTypeLabel = (durationType: number) => {
        switch (durationType) {
            case LeaveDurationType.FIRST_HALF: return 'First Half'
            case LeaveDurationType.SECOND_HALF: return 'Second Half'
            case LeaveDurationType.FULL_DAY: return 'Full Day'
            default: return 'Unknown'
        }
    }

    // Get leave details
    const { data: leaveData, isFetching: leaveFetching } = useQuery(
        useMemo(() => ["get-leave-details", leaveId], [leaveId]),
        async () => {
            const response = await getLeaveDetails(leaveId)
            if (response?.status == 2) {
                handleApiError(response)
            }
            if (response?.errorCode == 400 || response?.errorCode == 404) {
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
    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    if (showError404 || (!leaveId && !leaveFetching)) {
        return <Error404Container />
    }

    const isImage = (filename: string) =>
        [".jpeg", ".jpg", ".png", ".gif", ".webp"].some((ext) => filename.toLowerCase().endsWith(ext));

    const handleIconClick = (pdf: any) => {
        const pdfUrl = BASE_URL + `/${pdf}`;
        window.open(pdfUrl, "_blank");
    };

    return (
        leaveFetching ? (
            <Loading />
        ) : (
            <>
                <div className="container mx-auto px-4 py-6 max-w-6xl">
                    <div className="mb-6 flex items-center justify-between">
                        <Button
                            variant="lightPrimary"
                            size="sm"
                            onClick={() => router.back()}
                            className="flex items-center gap-2"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back
                        </Button>
                        <Badge
                            className={`flex items-center gap-1 ${getLeaveStatusColor(leaveData?.status)}`}
                        >
                            {getLeaveStatusIcon(leaveData?.status)}
                            {getLeaveStatusLabel(leaveData?.status)}
                        </Badge>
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
                                    <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                        <p className="text-primary text-sm whitespace-nowrap min-w-[120px]">User Name:</p>
                                        <p className="text-sm">{leaveData?.userId?.name || '-'}</p>
                                    </div>
                                    <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                        <p className="text-primary text-sm whitespace-nowrap min-w-[120px]">User Email:</p>
                                        <p className="text-sm">{leaveData?.userId?.email || '-'}</p>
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
                                <div className="grid xl:grid-cols-3 sm:grid-cols-2 grid-cols-1 gap-4">
                                    <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                        <p className="text-primary text-sm whitespace-nowrap min-w-[100px]">Leave Type:</p>
                                        <Badge className="bg-blue-100 text-blue-800 border-blue-200 text-sm">
                                            {getLeaveTypeLabel(leaveData?.leaveType)}
                                        </Badge>
                                    </div>
                                    <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                        <p className="text-primary text-sm whitespace-nowrap min-w-[100px]">Duration Type:</p>
                                        <Badge className="bg-purple-100 text-purple-800 border-purple-200 text-sm">
                                            {getDurationTypeLabel(leaveData?.durationType)}
                                        </Badge>
                                    </div>
                                    <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                        <p className="text-primary text-sm whitespace-nowrap min-w-[100px]">Total Days:</p>
                                        <p className="text-sm text-green-700">{leaveData?.totalDays || 0} day</p>
                                    </div>
                                    <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                        <p className="text-primary text-sm whitespace-nowrap min-w-[100px]">Start Date:</p>
                                        <p className="text-sm">{leaveData?.startDate ? moment(leaveData.startDate).format('DD MMM YYYY') : '-'}</p>
                                    </div>
                                    <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                        <p className="text-primary text-sm whitespace-nowrap min-w-[100px]">End Date:</p>
                                        <p className="text-sm">{leaveData?.endDate ? moment(leaveData.endDate).format('DD MMM YYYY') : '-'}</p>
                                    </div>
                                    <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                        <p className="text-primary text-sm whitespace-nowrap min-w-[100px]">Applied On:</p>
                                        <p className="text-sm">{leaveData?.createdAt ? moment(leaveData.createdAt).format('DD MMM YYYY') : '-'}</p>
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
                                        <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                            <p className="text-primary text-sm whitespace-nowrap min-w-[120px]">
                                                {leaveData.status === LeaveStatus.APPROVED ? 'Approved By:' : 'Rejected By:'}
                                            </p>
                                            <p className="text-sm">{leaveData?.approvedBy?.name || '-'}</p>
                                        </div>
                                        <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                            <p className="text-primary text-sm whitespace-nowrap min-w-[120px]">
                                                {leaveData.status === LeaveStatus.APPROVED ? 'Approved On:' : 'Rejected On:'}
                                            </p>
                                            <p className="text-sm">{leaveData?.approvedAt ? moment(leaveData.approvedAt).format('DD MMM YYYY, hh:mm A') : '-'}</p>
                                        </div>
                                    </div>
                                    {leaveData?.rejectionReason && (
                                        <div className="mt-4">
                                            <p className="text-primary text-sm mb-3 mt-5">Rejection Reason:</p>
                                            <div className="flex items-start gap-3 border border-border p-4 rounded-lg bg-background">
                                                <p className="text-sm">{leaveData.rejectionReason}</p>
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {/* Attachments */}
                        {leaveData?.attachments && leaveData.attachments.length > 0 && (
                            <Card>
                                <CardHeader>
                                    <div className="flex items-center gap-2">
                                        <FileText className="w-5 h-5 text-primary" />
                                        <h2 className="text-lg font-semibold">Attachments</h2>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                                        {leaveData.attachments
                                            .map((attachment: any, idx: number) => {
                                                return (
                                                    <div
                                                        key={idx}
                                                        className="border border-border p-2 rounded-lg bg-background flex flex-col items-center justify-center"
                                                    >
                                                        {isImage(attachment) ? (
                                                            <Image
                                                                onClick={() => handleClickImage(`${BASE_URL}/${attachment}`)}
                                                                src={`${BASE_URL}/${attachment}`}
                                                                alt="media"
                                                                height={180}
                                                                width={200}
                                                                className="object-cover cursor-pointer"
                                                            />
                                                        ) : <div
                                                            className="w-full h-[140px] flex flex-col items-center justify-center cursor-pointer"
                                                            onClick={() => handleIconClick(attachment)}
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
                    </div>
                </div>
            </>
        )
    )
}

export default LeaveDetails